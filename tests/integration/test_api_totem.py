"""Testes de integração da API local do Totem (Modo A — Fase 2)."""

from __future__ import annotations

from contextlib import contextmanager
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from gestor_comercial.api.app import criar_app
from gestor_comercial.api.contexto import montar
from gestor_comercial.domain.categoria import Categoria
from gestor_comercial.domain.enums import PerfilUsuario, TipoConexaoImpressora
from gestor_comercial.domain.impressora import Impressora
from gestor_comercial.domain.produto import Produto
from gestor_comercial.domain.usuario import Usuario
from gestor_comercial.repository.base import Base
from gestor_comercial.repository.unit_of_work import UnitOfWork
from gestor_comercial.services.auth_service import AuthService
from gestor_comercial.services.caixa_service import CaixaService
from gestor_comercial.services.pareamento_service import Papel, PareamentoService


@pytest.fixture
def uow():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    sessao = sessionmaker(bind=engine)()
    unidade = UnitOfWork(session=sessao)
    yield unidade
    sessao.close()


@pytest.fixture
def api(uow):
    @contextmanager
    def abrir_contexto():
        yield montar(uow)

    with TestClient(criar_app(abrir_contexto), raise_server_exceptions=False) as cliente:
        yield cliente


@pytest.fixture
def gerente(uow):
    usuario = uow.usuarios.salvar(
        Usuario(nome="Gerente", perfil=PerfilUsuario.GERENTE, ativo=True)
    )
    uow.commit()
    return usuario


@pytest.fixture
def caixa_aberto(uow, gerente):
    auth = AuthService(uow)
    auth.assumir_operador_do_turno(gerente)
    return CaixaService(uow, auth).abrir(Decimal("100.00"))


@pytest.fixture
def produtos(uow):
    cat = uow.categorias.salvar(Categoria(nome="Lanches", ativo=True))
    p1 = uow.produtos.salvar(
        Produto(nome="X-Burger", preco=Decimal("19.00"), categoria_id=cat.id, ativo=True)
    )
    p2 = uow.produtos.salvar(
        Produto(nome="Refrigerante", preco=Decimal("7.50"), categoria_id=cat.id, ativo=True)
    )
    inativo = uow.produtos.salvar(
        Produto(nome="Desativado", preco=Decimal("10.00"), categoria_id=cat.id, ativo=False)
    )
    arquivado = uow.produtos.salvar(
        Produto(
            nome="Arquivado",
            preco=Decimal("10.00"),
            categoria_id=cat.id,
            ativo=False,
            arquivado=True,
        )
    )
    uow.commit()
    return p1, p2, inativo, arquivado


@pytest.fixture
def cabecalho_totem(uow):
    token = PareamentoService(uow).gerar(Papel.TOTEM)
    return {"X-Token-Atendente": token}


@pytest.fixture
def cabecalho_atendente(uow):
    token = PareamentoService(uow).gerar(Papel.ATENDENTE)
    return {"X-Token-Atendente": token}


@pytest.fixture
def impressora_padrao(uow):
    imp = uow.impressoras.salvar(
        Impressora(
            nome="Balcão",
            tipo_conexao=TipoConexaoImpressora.ARQUIVO,
            caminho_arquivo="/tmp/cupom_teste_totem.txt",
            ativa=True,
            padrao=True,
        )
    )
    uow.commit()
    return imp


def test_previa_calcula_linhas_e_total_sem_gravar_nada(
    api, cabecalho_totem, caixa_aberto, produtos, uow
):
    p1, p2, _, _ = produtos

    resposta = api.post(
        "/api/v1/totem/previa",
        headers=cabecalho_totem,
        json={
            "itens": [
                {"produto_id": p1.id, "quantidade": 2, "observacao": "sem cebola"},
                {"produto_id": p2.id, "quantidade": 1},
            ]
        },
    )

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["versao_contrato"] == 1
    assert corpo["total"] == "45.50"
    assert corpo["linhas"] == [
        {
            "produto_id": p1.id,
            "nome": "X-Burger",
            "quantidade": 2,
            "unitario": "19.00",
            "subtotal": "38.00",
            "observacao": "sem cebola",
        },
        {
            "produto_id": p2.id,
            "nome": "Refrigerante",
            "quantidade": 1,
            "unitario": "7.50",
            "subtotal": "7.50",
            "observacao": None,
        },
    ]
    assert uow.comandas.listar_todos() == []
    assert uow.itens.listar_todos() == []


def test_previa_recusa_sem_caixa_aberto_e_produto_arquivado_ou_desativado(
    api, cabecalho_totem, produtos, uow, gerente
):
    p1, _, inativo, arquivado = produtos

    sem_caixa = api.post(
        "/api/v1/totem/previa",
        headers=cabecalho_totem,
        json={"itens": [{"produto_id": p1.id, "quantidade": 1}]},
    )
    assert sem_caixa.status_code == 409
    assert "Não há caixa aberto" in sem_caixa.json()["mensagem"]

    auth = AuthService(uow)
    auth.assumir_operador_do_turno(gerente)
    CaixaService(uow, auth).abrir(Decimal("50.00"))

    r_arq = api.post(
        "/api/v1/totem/previa",
        headers=cabecalho_totem,
        json={"itens": [{"produto_id": arquivado.id, "quantidade": 1}]},
    )
    assert r_arq.status_code == 409
    assert "excluído do cardápio" in r_arq.json()["mensagem"]

    r_ina = api.post(
        "/api/v1/totem/previa",
        headers=cabecalho_totem,
        json={"itens": [{"produto_id": inativo.id, "quantidade": 1}]},
    )
    assert r_ina.status_code == 409
    assert "está desativado" in r_ina.json()["mensagem"]


@pytest.mark.parametrize(
    "payload",
    [
        {"itens": []},
        {"itens": [{"produto_id": 1, "quantidade": 1}] * 31},
        {"itens": [{"produto_id": 1, "quantidade": 0}]},
        {"itens": [{"produto_id": 1, "quantidade": 21}]},
        {"itens": [{"produto_id": 1, "quantidade": 1, "observacao": "x" * 81}]},
    ],
)
def test_previa_aplica_limites_pydantic_422(api, cabecalho_totem, caixa_aberto, payload):
    resposta = api.post("/api/v1/totem/previa", headers=cabecalho_totem, json=payload)
    assert resposta.status_code == 422


def test_previa_bloqueia_atendente_com_403_e_sem_token_com_401(
    api, cabecalho_atendente, caixa_aberto, produtos
):
    p1, *_ = produtos
    corpo = {"itens": [{"produto_id": p1.id, "quantidade": 1}]}

    assert api.post("/api/v1/totem/previa", json=corpo).status_code == 401
    assert (
        api.post("/api/v1/totem/previa", headers=cabecalho_atendente, json=corpo).status_code == 403
    )
