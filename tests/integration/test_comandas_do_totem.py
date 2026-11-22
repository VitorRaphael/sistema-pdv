"""B2.3 — pedidos do totem pagos pelo app do atendente (temporário).

Até o totem ter API de pagamento própria, o garçom recebe no celular os
pedidos que o totem gerou e cobra por lá. Antes de dar ao app um painel com
essas comandas, este arquivo prova que o caminho de pagamento que o atendente
já tem serve para elas sem regra nova: pagar uma comanda do totem pela API do
atendente dispara o MESMO `ImpressaoService.imprimir_ao_quitar` que o PDV chama
ao quitar (`MainWindow._imprimir_recibo`) — a produção, que esperava o
pagamento, vai para a cozinha, e o recibo sai na impressora padrão.
"""

from __future__ import annotations

import uuid
from contextlib import contextmanager
from datetime import datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from gestor_comercial.api.app import criar_app
from gestor_comercial.api.contexto import montar
from gestor_comercial.api.rotas import HEADER_DO_TOKEN
from gestor_comercial.domain.caixa import Caixa
from gestor_comercial.domain.impressora import Impressora
from gestor_comercial.repository.base import Base
from gestor_comercial.services.impressao_service import ImpressaoService
from gestor_comercial.services.pareamento_service import Papel, PareamentoService


@pytest.fixture
def session():
    """A `Session` que atravessa threads — mesma razão de `test_api_local.py`.

    O `TestClient` roda a rota numa thread do pool; com o pool padrão do banco
    em memória, cada thread veria um banco vazio diferente.
    """
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as db_session:
        yield db_session


@pytest.fixture
def caixa_do_gerente(uow, gerente):
    """Turno aberto pelo gerente: é dele a identidade que o servidor assume."""
    return uow.caixas.salvar(
        Caixa(
            valor_abertura=Decimal("100.00"),
            aberto_em=datetime(2026, 11, 22, 17, 0),
            aberto_por_id=gerente.id,
        )
    )


@pytest.fixture
def impressoras(uow, categoria):
    """A chapa recebe a categoria do produto; o caixa é a padrão (via, pré-conta, recibo)."""
    chapa = uow.impressoras.salvar(Impressora(nome="Chapa", colunas=32, ativa=True, padrao=False))
    caixa = uow.impressoras.salvar(Impressora(nome="Caixa", colunas=32, ativa=True, padrao=True))
    categoria.impressora_id = chapa.id
    uow.categorias.salvar(categoria)
    uow.commit()
    return chapa, caixa


@pytest.fixture
def api(uow, driver):
    """O app inteiro sobre a Session da suíte, com o driver de impressão falso."""

    @contextmanager
    def abrir_contexto():
        contexto = montar(uow)
        object.__setattr__(
            contexto, "impressao", ImpressaoService(uow, contexto.auth, abrir_driver=driver)
        )
        yield contexto

    with TestClient(criar_app(abrir_contexto), raise_server_exceptions=False) as cliente:
        yield cliente


@pytest.fixture
def cabecalho_atendente(uow):
    return {HEADER_DO_TOKEN: PareamentoService(uow).gerar(Papel.ATENDENTE)}


@pytest.fixture
def cabecalho_totem(uow):
    return {HEADER_DO_TOKEN: PareamentoService(uow).gerar(Papel.TOTEM)}


def _pedido_do_totem(api, cabecalho_totem, produto, quantidade=1, nome_cliente=None):
    corpo = {
        "chave": str(uuid.uuid4()),
        "itens": [{"produto_id": produto.id, "quantidade": quantidade}],
    }
    if nome_cliente is not None:
        corpo["nome_cliente"] = nome_cliente
    resposta = api.post("/api/v1/totem/pedidos", headers=cabecalho_totem, json=corpo)
    assert resposta.status_code == 201, resposta.text
    return resposta.json()


# ----------------------------------------------------------------------
# 1. A prova: pagar pedido do totem pela API do atendente é o quitar do PDV
# ----------------------------------------------------------------------


def test_pagar_pedido_do_totem_pela_api_do_atendente_imprime_cozinha_e_recibo_como_o_pdv(
    api,
    uow,
    driver,
    monkeypatch,
    cabecalho_atendente,
    cabecalho_totem,
    caixa_do_gerente,
    produto,
    impressoras,
):
    chamadas_ao_quitar: list[int] = []
    quitar_original = ImpressaoService.imprimir_ao_quitar

    def espiao(self, comanda_id):
        chamadas_ao_quitar.append(comanda_id)
        return quitar_original(self, comanda_id)

    monkeypatch.setattr(ImpressaoService, "imprimir_ao_quitar", espiao)

    criado = _pedido_do_totem(api, cabecalho_totem, produto, quantidade=2, nome_cliente="Vitor")
    comanda_id = criado["comanda_id"]
    # Na criação só a via do cliente sai, no caixa; a chapa não viu nada.
    assert driver.cupons_de("Chapa") == 0
    assert driver.cupons_de("Caixa") == 1

    # O atendente lê a conta do totem pela rota de pagamento de sempre.
    conta = api.get(f"/api/v1/comandas/{comanda_id}/pagamento", headers=cabecalho_atendente)
    assert conta.status_code == 200
    assert conta.json()["mesa_numero"] is None
    assert conta.json()["total"] == "20.00"

    # Fecha a conta (ABERTA → EM_CONFERENCIA) e paga tudo.
    fechada = api.post(f"/api/v1/comandas/{comanda_id}/fechar-conta", headers=cabecalho_atendente)
    assert fechada.status_code == 200
    assert fechada.json()["status"] == "EM_CONFERENCIA"
    assert driver.cupons_de("Chapa") == 0
    cupons_no_caixa = driver.cupons_de("Caixa")

    paga = api.post(
        f"/api/v1/comandas/{comanda_id}/pagamentos",
        headers=cabecalho_atendente,
        json={"forma": "PIX", "valor": "20,00", "chave": str(uuid.uuid4())},
    )

    assert paga.status_code == 201
    corpo = paga.json()
    assert corpo["comanda_fechada"] is True
    assert corpo["impressao"]["sucesso"] is True
    # O mesmo caminho único do PDV, uma vez.
    assert chamadas_ao_quitar == [comanda_id]
    # Cozinha: a produção que esperava o pagamento, com o número do totem.
    assert driver.cupons_de("Chapa") == 1
    assert "TOTEM T-001" in driver.texto_de("Chapa")
    assert "X-Burger" in driver.texto_de("Chapa")
    # Caixa: o recibo, e nada mais.
    assert driver.cupons_de("Caixa") == cupons_no_caixa + 1
    assert all(item.impresso_em is not None for item in uow.itens.listar_por_comanda(comanda_id))
    assert uow.comandas.buscar_por_id(comanda_id).status.value == "FECHADA"
