"""O contrato v1 exercitado ponta a ponta — V2 Fase 1.

Testes de integração de verdade: sobem o app do FastAPI inteiro (tratadores de
erro, dependências, validação do pydantic) sobre o banco em memória da suíte, e
batem nas rotas com HTTP. O que eles trancam é o que `docs/mobile/contrato-da-api.md`
promete ao app do atendente — se uma destas asserções mudar, é o celular do
garçom que quebra em campo, e a mudança tem que passar pelo documento primeiro.

Os services são os MESMOS do PDV, montados sobre a `Session` da suíte: o
`abrir_contexto` de teste devolve o contexto já pronto e NÃO fecha a sessão no
fim (a fixture `session` é a dona dela).
"""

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
from gestor_comercial.api.schemas import VERSAO_CONTRATO
from gestor_comercial.domain.caixa import Caixa
from gestor_comercial.domain.produto import Produto
from gestor_comercial.repository.base import Base
from gestor_comercial.domain.subcategoria import Subcategoria
from gestor_comercial.services.impressao_service import ImpressaoService
from gestor_comercial.services.pareamento_service import PareamentoService
from tests.conftest import PIN_LOGIN

SENHA_ERRADA = "00000000"


@pytest.fixture
def session():
    """Substitui a `session` da suíte por uma que ATRAVESSA THREADS.

    A fixture padrão usa `sqlite:///:memory:` com o pool que o SQLAlchemy
    escolhe sozinho para banco em memória: **uma conexão por thread**, e cada
    conexão em memória é um banco VAZIO diferente. O `TestClient` roda a rota
    numa thread do pool do Starlette, então lá o banco não teria tabela nenhuma
    — "no such table: loja_config" no primeiro teste.

    `StaticPool` + `check_same_thread=False` fazem todas as threads
    compartilharem a MESMA conexão, que é o que torna o banco em memória
    visível para a rota. Não é o desenho da produção (lá cada requisição abre a
    sua conexão contra um arquivo, com WAL e `busy_timeout` cuidando da
    concorrência); é a única forma de um banco em memória ser um banco só.
    """
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    with factory() as db_session:
        yield db_session


@pytest.fixture
def caixa_do_gerente(uow, gerente):
    """Turno aberto POR alguém — é de quem o servidor assume a identidade.

    Diferente do `caixa_aberto` da suíte, que não grava `aberto_por_id`: aqui o
    operador importa, porque é o `usuario_id` que vai parar na venda lançada
    pelo celular.
    """
    return uow.caixas.salvar(
        Caixa(
            valor_abertura=Decimal("100.00"),
            aberto_em=datetime(2026, 9, 24, 17, 0),
            aberto_por_id=gerente.id,
        )
    )


@pytest.fixture
def api(uow, driver):
    """O app sobre a Session da suíte, com driver de impressão falso.

    `montar()` e não `abrir_contexto_de_producao()`: o de produção abriria uma
    `Session` nova contra o banco em disco, e o teste passaria a depender da
    máquina de quem o roda.
    """

    @contextmanager
    def abrir_contexto():
        contexto = montar(uow)
        # O driver falso entra por aqui e não pelo `montar`: só o teste precisa
        # trocá-lo, e `montar` não deve ganhar um parâmetro que a produção nunca
        # usa.
        object.__setattr__(
            contexto, "impressao", ImpressaoService(uow, contexto.auth, abrir_driver=driver)
        )
        yield contexto

    with TestClient(criar_app(abrir_contexto), raise_server_exceptions=False) as cliente:
        yield cliente


@pytest.fixture
def comandas(uow, auth, gerente):
    """O `ComandaService` do PDV, para o teste montar o cenário pelo balcão.

    Existe aqui e não no `conftest` da suíte porque só estes testes precisam
    montar uma conta "pelo lado do PDV" antes de o celular falar com ela.
    """
    from gestor_comercial.services.comanda_service import ComandaService

    return ComandaService(uow, auth)


@pytest.fixture
def token(uow):
    return PareamentoService(uow).gerar()


@pytest.fixture
def cabecalho(token):
    return {HEADER_DO_TOKEN: token}


# ----------------------------------------------------------------------
# Saúde e pareamento
# ----------------------------------------------------------------------


def test_saude_responde_sem_token(api):
    """A única rota aberta. Sem ela o app não teria como saber se achou o caixa."""
    resposta = api.get("/api/v1/saude")

    assert resposta.status_code == 200
    assert resposta.json()["versao_contrato"] == VERSAO_CONTRATO


def test_saude_diz_se_ja_existe_pareamento(api, uow):
    assert api.get("/api/v1/saude").json()["pareado"] is False

    PareamentoService(uow).gerar()

    assert api.get("/api/v1/saude").json()["pareado"] is True


@pytest.mark.parametrize("rota", ["/api/v1/cardapio", "/api/v1/mesas"])
def test_rota_protegida_sem_token_devolve_401(api, rota):
    resposta = api.get(rota)

    assert resposta.status_code == 401
    assert resposta.json()["codigo"] == "NaoAutorizadoError"


def test_token_errado_devolve_401(api, token):
    resposta = api.get("/api/v1/cardapio", headers={HEADER_DO_TOKEN: token + "x"})

    assert resposta.status_code == 401


def test_gerar_token_novo_derruba_o_anterior(api, uow, token):
    """A ferramenta do dono quando um celular some: um QR novo desparea o antigo."""
    antigo = {HEADER_DO_TOKEN: token}
    assert api.get("/api/v1/mesas", headers=antigo).status_code == 200

    PareamentoService(uow).gerar()

    assert api.get("/api/v1/mesas", headers=antigo).status_code == 401


def test_revogar_derruba_todo_mundo(api, uow, cabecalho):
    PareamentoService(uow).revogar()

    assert api.get("/api/v1/mesas", headers=cabecalho).status_code == 401


# ----------------------------------------------------------------------
# Cardápio
# ----------------------------------------------------------------------


def test_cardapio_traz_produto_vendavel_com_preco_em_texto(api, cabecalho, produto):
    corpo = api.get("/api/v1/cardapio", headers=cabecalho).json()

    (item,) = corpo["produtos"]
    assert item["nome"] == "X-Burger"
    # String, nunca número: float destrói centavo, e é a regra 1 do contrato.
    assert item["preco"] == "10.00"
    assert isinstance(item["preco"], str)


def test_cardapio_esconde_produto_desativado(api, cabecalho, uow, produto):
    """O mesmo "acabou o pão" que some do balcão tem que sumir do celular."""
    produto.ativo = False
    uow.produtos.salvar(produto)
    uow.commit()

    assert api.get("/api/v1/cardapio", headers=cabecalho).json()["produtos"] == []


def test_cardapio_agrupa_subcategoria_dentro_da_categoria(api, cabecalho, uow, categoria):
    sub = uow.subcategorias.salvar(Subcategoria(nome="Podrão", categoria_id=categoria.id))
    uow.produtos.salvar(
        Produto(
            nome="Podrão Simples",
            preco=Decimal("12.00"),
            categoria_id=categoria.id,
            subcategoria_id=sub.id,
        )
    )
    uow.commit()

    corpo = api.get("/api/v1/cardapio", headers=cabecalho).json()

    (categoria_json,) = corpo["categorias"]
    assert [s["nome"] for s in categoria_json["subcategorias"]] == ["Podrão"]
    assert corpo["produtos"][0]["subcategoria_id"] == sub.id


def test_categoria_sem_produto_vendavel_nao_vira_aba_vazia(api, cabecalho, categoria):
    """Categoria existe, nenhum produto dentro: o garçom não pode ver aba vazia."""
    assert api.get("/api/v1/cardapio", headers=cabecalho).json()["categorias"] == []


# ----------------------------------------------------------------------
# Mesas
# ----------------------------------------------------------------------


def test_mesa_livre_vem_sem_comanda(api, cabecalho, mesa):
    (salao,) = api.get("/api/v1/mesas", headers=cabecalho).json()["mesas"]

    assert salao["numero"] == 1
    assert salao["status"] == "LIVRE"
    assert salao["comanda_id"] is None
    assert salao["total"] == "0.00"


def test_mesa_ocupada_traz_a_comanda_e_o_total(
    api, cabecalho, mesa, produto, caixa_do_gerente, comandas
):
    comanda = comandas.abrir_por_mesa(mesa.id)
    comandas.lancar_item(comanda.id, produto.id, quantidade=2)

    (salao,) = api.get("/api/v1/mesas", headers=cabecalho).json()["mesas"]

    assert salao["status"] == "OCUPADA"
    assert salao["comanda_id"] == comanda.id
    assert salao["total"] == "20.00"


# ----------------------------------------------------------------------
# Pedidos
# ----------------------------------------------------------------------


def _pedido(**campos):
    corpo = {"pin": PIN_LOGIN, "itens": [{"produto_id": 1, "quantidade": 1}]}
    corpo.update(campos)
    return corpo


def test_pedido_na_mesa_abre_comanda_lanca_e_devolve_201(
    api, cabecalho, mesa, produto, caixa_do_gerente, uow
):
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 2}]),
    )

    assert resposta.status_code == 201
    corpo = resposta.json()
    assert corpo["origem"] == "MESA"
    assert corpo["itens_lancados"] == 1
    assert corpo["total"] == "20.00"
    assert corpo["versao_contrato"] == VERSAO_CONTRATO

    comanda = uow.comandas.buscar_por_id(corpo["comanda_id"])
    assert comanda.mesa_id == mesa.id


def test_venda_do_celular_fica_no_turno_do_operador_do_pdv(
    api, cabecalho, mesa, produto, caixa_do_gerente, gerente, uow
):
    """A decisão de 2026-09-24: quem "lança" é quem abriu o caixa.

    É o que faz o pedido do celular aparecer no MESMO turno que o pai do Vitor
    vê na tela, com o mesmo nome no relatório de fechamento.
    """
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    )

    comanda = uow.comandas.buscar_por_id(resposta.json()["comanda_id"])
    assert comanda.usuario_id == gerente.id
    assert comanda.caixa_id == caixa_do_gerente.id


def test_pedido_vincula_o_atendente_escolhido_no_app(
    api, cabecalho, mesa, produto, caixa_do_gerente, funcionario, uow
):
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(
            mesa_id=mesa.id,
            funcionario_id=funcionario.id,
            itens=[{"produto_id": produto.id, "quantidade": 1}],
        ),
    )

    comanda = uow.comandas.buscar_por_id(resposta.json()["comanda_id"])
    assert comanda.atendente_id == funcionario.id


def test_segundo_pedido_na_mesma_mesa_acrescenta_na_mesma_comanda(
    api, cabecalho, mesa, produto, caixa_do_gerente
):
    """Duas rodadas do mesmo cliente não podem virar duas contas."""
    primeira = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    ).json()
    segunda = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    ).json()

    assert segunda["comanda_id"] == primeira["comanda_id"]
    assert segunda["total"] == "20.00"


def test_pedido_por_comanda_id_acrescenta_na_conta_existente(
    api, cabecalho, mesa, produto, caixa_do_gerente, comandas
):
    comanda = comandas.abrir_por_mesa(mesa.id)

    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(comanda_id=comanda.id, itens=[{"produto_id": produto.id, "quantidade": 3}]),
    )

    assert resposta.status_code == 201
    assert resposta.json()["comanda_id"] == comanda.id
    assert resposta.json()["total"] == "30.00"


def test_mesa_e_comanda_juntas_sao_recusadas(api, cabecalho, mesa, produto, caixa_do_gerente):
    """Bug do app; resolver na marra gravaria na conta errada de um cliente real."""
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, comanda_id=1, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    )

    assert resposta.status_code == 409
    assert resposta.json()["codigo"] == "RegraDeNegocioError"


def test_pedido_sem_mesa_nem_comanda_e_recusado(api, cabecalho, produto, caixa_do_gerente):
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(itens=[{"produto_id": produto.id, "quantidade": 1}]),
    )

    assert resposta.status_code == 409


def test_senha_errada_devolve_401(api, cabecalho, mesa, produto, caixa_do_gerente):
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(
            mesa_id=mesa.id, pin=SENHA_ERRADA, itens=[{"produto_id": produto.id, "quantidade": 1}]
        ),
    )

    assert resposta.status_code == 401
    assert resposta.json()["codigo"] == "NaoAutorizadoError"


def test_sem_caixa_aberto_devolve_409_com_a_frase_do_pdv(api, cabecalho, mesa, produto):
    """O garçom precisa ler "não há caixa aberto" e ir avisar o balcão."""
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    )

    assert resposta.status_code == 409
    assert "caixa aberto" in resposta.json()["mensagem"]


def test_produto_inexistente_devolve_404(api, cabecalho, mesa, caixa_do_gerente):
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": 9999, "quantidade": 1}]),
    )

    assert resposta.status_code == 404
    assert resposta.json()["codigo"] == "RecursoNaoEncontradoError"


def test_mesa_inexistente_devolve_404(api, cabecalho, produto, caixa_do_gerente):
    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=9999, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    )

    assert resposta.status_code == 404


def test_produto_desativado_devolve_409(api, cabecalho, mesa, produto, caixa_do_gerente, uow):
    produto.ativo = False
    uow.produtos.salvar(produto)
    uow.commit()

    resposta = api.post(
        "/api/v1/pedidos",
        headers=cabecalho,
        json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 1}]),
    )

    assert resposta.status_code == 409


def test_corpo_malformado_devolve_422_sem_vazar_ingles(api, cabecalho, caixa_do_gerente):
    resposta = api.post("/api/v1/pedidos", headers=cabecalho, json={"pin": PIN_LOGIN})

    assert resposta.status_code == 422
    assert resposta.json()["codigo"] == "RequisicaoInvalida"
    assert "field required" not in resposta.text


def test_pedido_sem_itens_e_recusado(api, cabecalho, mesa, caixa_do_gerente):
    resposta = api.post(
        "/api/v1/pedidos", headers=cabecalho, json=_pedido(mesa_id=mesa.id, itens=[])
    )

    assert resposta.status_code == 422


# ----------------------------------------------------------------------
# A regra 2 do contrato: falha de impressão NÃO é erro
# ----------------------------------------------------------------------


def test_impressora_apagada_nao_derruba_o_pedido(
    api, cabecalho, mesa, produto, caixa_do_gerente, impressora, driver_que_falha, uow
):
    """A venda já está gravada e o cliente já pediu: 201, com aviso âmbar.

    O app mostra "pedido registrado, avise a cozinha" e **nunca** oferece
    "tentar de novo" — reenviar duplicaria o pedido.
    """
    from gestor_comercial.api.contexto import montar

    # Este teste precisa do driver que falha, então remonta o contexto.
    @contextmanager
    def abrir_contexto():
        contexto = montar(uow)
        object.__setattr__(
            contexto,
            "impressao",
            ImpressaoService(uow, contexto.auth, abrir_driver=driver_que_falha),
        )
        yield contexto

    with TestClient(criar_app(abrir_contexto), raise_server_exceptions=False) as cliente:
        resposta = cliente.post(
            "/api/v1/pedidos",
            headers=cabecalho,
            json=_pedido(mesa_id=mesa.id, itens=[{"produto_id": produto.id, "quantidade": 1}]),
        )

    assert resposta.status_code == 201
    impressao = resposta.json()["impressao"]
    assert impressao["sucesso"] is False
    assert impressao["mensagem"]
    # O item foi gravado apesar do papel não ter saído.
    assert uow.itens.listar_por_comanda(resposta.json()["comanda_id"])
