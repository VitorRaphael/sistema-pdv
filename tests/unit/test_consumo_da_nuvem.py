"""O consumo em aberto que o app do dono lê (V2 Fase 4).

É só espelho: o que se prende é que o saldo publicado é o do PDV (a fórmula
única), que quem não deve nada some, e que o documento vazio também sobe — é ele
que tira da tela do dono uma dívida já quitada.
"""

from datetime import datetime
from decimal import Decimal

import pytest

from gestor_comercial.domain.enums import FormaPagamento
from gestor_comercial.nuvem.cliente import ClienteDeMemoria
from gestor_comercial.nuvem.consumo import MAXIMO_DE_RETIRADAS, montar_consumo_em_aberto
from gestor_comercial.nuvem.metricas import PublicadorDeMetricas
from gestor_comercial.services.comanda_service import ComandaService
from gestor_comercial.services.pagamento_service import PagamentoService
from tests.conftest import PIN_GERENTE

D = Decimal
GERADO = datetime(2026, 10, 31, 12, 0)
ASSINATURA = '{"v":1,"w":400,"h":150,"tracos":[[[10,90],[50,60],[90,110],[130,70]]]}'


def _r(id_, func_id, nome, valor, quitado="0", dia=1, ativo=True):
    valor, quitado = D(valor), D(quitado)
    return {
        "id": id_, "funcionario_id": func_id, "nome": nome, "ativo": ativo,
        "em": datetime(2026, 10, dia, 12, 0), "valor": valor, "quitado": quitado,
        "pendente": valor - quitado,
    }


def test_soma_o_saldo_por_funcionario_e_o_total():
    d = montar_consumo_em_aberto(
        [_r(1, 7, "Zé", "10.00"), _r(2, 7, "Zé", "20.00", "5.00"), _r(3, 9, "Ana", "8.50")], GERADO
    )
    assert d["total_em_aberto"] == "33.50"
    assert [(f["nome"], f["saldo"]) for f in d["funcionarios"]] == [("Ana", "8.50"), ("Zé", "25.00")]
    ze = d["funcionarios"][1]
    assert ze["funcionario_id"] == 7
    assert [r["pendente"] for r in ze["retiradas"]] == ["10.00", "15.00"]
    assert ze["retiradas"][1] == {"id": 2, "em": "2026-10-01T12:00:00", "valor": "20.00", "quitado": "5.00", "pendente": "15.00"}


def test_retirada_ja_quitada_nao_entra_e_quem_nao_deve_some():
    d = montar_consumo_em_aberto([_r(1, 7, "Zé", "10.00", "10.00")], GERADO)
    assert d["funcionarios"] == [] and d["total_em_aberto"] == "0.00"


def test_sem_nenhuma_retirada_o_documento_vazio_existe():
    d = montar_consumo_em_aberto([], GERADO)
    assert d["tipo"] == "CONSUMO_EM_ABERTO" and d["funcionarios"] == []


def test_a_fila_mantem_a_ordem_do_mais_antigo_e_corta_a_lista_sem_cortar_o_saldo():
    retiradas = [_r(i, 7, "Zé", "1.00", dia=1) for i in range(1, MAXIMO_DE_RETIRADAS + 6)]
    ze = montar_consumo_em_aberto(retiradas, GERADO)["funcionarios"][0]
    assert len(ze["retiradas"]) == MAXIMO_DE_RETIRADAS
    assert ze["retiradas_omitidas"] == 5
    assert ze["saldo"] == f"{MAXIMO_DE_RETIRADAS + 5:.2f}"  # o saldo cobre as 25, não as 20
    assert [r["id"] for r in ze["retiradas"]][:2] == [1, 2]


def test_desativado_continua_aparecendo_porque_a_divida_nao_some_com_ele():
    d = montar_consumo_em_aberto([_r(1, 7, "Zé", "10.00", ativo=False)], GERADO)
    assert d["funcionarios"][0]["ativo"] is False


def test_dinheiro_em_decimal_e_texto():
    d = montar_consumo_em_aberto([_r(1, 7, "Zé", "0.10"), _r(2, 7, "Zé", "0.20")], GERADO)
    assert d["funcionarios"][0]["saldo"] == "0.30"


# -- o banco de verdade ----------------------------------------------------------------


@pytest.fixture
def comandas(uow, auth):
    return ComandaService(uow, auth)


@pytest.fixture
def pagamentos(uow, auth, comandas, funcionarios):
    return PagamentoService(uow, auth, comandas, funcionarios)


def _consumir(comandas, pagamentos, produto, funcionario_id, quantidade=1):
    comanda = comandas.abrir_balcao()
    comandas.lancar_item(comanda.id, produto.id, quantidade)
    comandas.fechar_para_conferencia(comanda.id)
    pagamentos.registrar(
        comanda.id, FormaPagamento.CONSUMO_INTERNO, D(produto.preco) * quantidade,
        traco_assinatura=ASSINATURA, funcionario_consumo_id=funcionario_id,
    )


def _doc(nuvem):
    return nuvem.documentos[("restaurantes/loja/consumo", "em_aberto")]


def test_o_pdv_publica_o_saldo_e_acompanha_a_quitacao_parcial_e_total(
    uow, comandas, pagamentos, produto, funcionario, gerente, caixa_aberto
):
    _consumir(comandas, pagamentos, produto, funcionario.id, quantidade=2)
    nuvem = ClienteDeMemoria()
    pub = PublicadorDeMetricas(uow, nuvem, "loja")
    pub.publicar(datetime.now())

    saldo = pagamentos.calcular_saldo_devedor(funcionario.id)
    (pessoa,) = _doc(nuvem)["funcionarios"]
    assert (pessoa["funcionario_id"], pessoa["nome"], pessoa["saldo"]) == (funcionario.id, funcionario.nome, f"{saldo:.2f}")

    # quitação parcial feita pelo PDV: o documento acompanha
    pagamentos.quitar(funcionario.id, D("1.00"), PIN_GERENTE)
    pub.publicar(datetime.now())
    assert _doc(nuvem)["funcionarios"][0]["saldo"] == f"{saldo - D('1.00'):.2f}"
    assert _doc(nuvem)["funcionarios"][0]["retiradas"][0]["quitado"] == "1.00"

    # quitação total: o documento vazio sobe e tira a dívida da tela
    pagamentos.dar_baixa_no_consumo(funcionario.id, PIN_GERENTE)
    pub.publicar(datetime.now())
    assert _doc(nuvem)["funcionarios"] == [] and _doc(nuvem)["total_em_aberto"] == "0.00"


def test_o_consumo_nao_sobe_de_novo_se_nada_mudou(
    uow, comandas, pagamentos, produto, funcionario, gerente, caixa_aberto
):
    _consumir(comandas, pagamentos, produto, funcionario.id)
    nuvem = ClienteDeMemoria()
    pub = PublicadorDeMetricas(uow, nuvem, "loja")
    pub.publicar(datetime.now())
    antes = [e for e in nuvem.envios if e[1] == "em_aberto"]
    pub.publicar(datetime.now())
    assert [e for e in nuvem.envios if e[1] == "em_aberto"] == antes


def test_sem_nenhum_consumo_o_documento_vazio_sobe_uma_vez(uow, gerente, caixa_aberto):
    nuvem = ClienteDeMemoria()
    pub = PublicadorDeMetricas(uow, nuvem, "loja")
    pub.publicar(datetime.now())
    assert _doc(nuvem)["funcionarios"] == []
    pub.publicar(datetime.now())
    assert len([e for e in nuvem.envios if e[1] == "em_aberto"]) == 1


def test_saldo_publicado_bate_com_o_do_service_para_mais_de_um_funcionario(
    uow, comandas, pagamentos, produto, funcionarios, funcionario, gerente, caixa_aberto
):
    outro = funcionarios.criar("Outro", "Cozinha")
    _consumir(comandas, pagamentos, produto, funcionario.id)
    _consumir(comandas, pagamentos, produto, outro.id, quantidade=3)
    nuvem = ClienteDeMemoria()
    PublicadorDeMetricas(uow, nuvem, "loja").publicar(datetime.now())

    publicados = {f["funcionario_id"]: f["saldo"] for f in _doc(nuvem)["funcionarios"]}
    for f in (funcionario, outro):
        assert publicados[f.id] == f"{pagamentos.calcular_saldo_devedor(f.id):.2f}"


# -- a retirada com os itens (2026-11-07) ---------------------------------------------------


def _mes(nuvem, ano, mes):
    return nuvem.documentos[("restaurantes/loja/consumo", f"mes-{ano}-{mes:02d}")]


def test_a_retirada_do_mes_leva_os_itens_que_o_funcionario_pegou(
    uow, comandas, pagamentos, produto, funcionario, gerente, caixa_aberto
):
    """Ao abrir uma retirada o dono vê, abaixo da assinatura, o que foi levado:
    produto, quantidade, valor e quando (a discriminação do modal do PDV)."""
    _consumir(comandas, pagamentos, produto, funcionario.id, quantidade=2)
    nuvem = ClienteDeMemoria()
    agora = datetime.now()
    PublicadorDeMetricas(uow, nuvem, "loja").publicar(agora)

    (retirada,) = _mes(nuvem, agora.year, agora.month)["retiradas"]
    (item,) = retirada["itens"]
    assert item["produto"] == produto.nome
    assert item["quantidade"] == 2
    assert item["valor_unitario"] == f"{D(produto.preco):.2f}"
    assert item["valor"] == f"{D(produto.preco) * 2:.2f}"
    assert item["em"].startswith(f"{agora.year}-{agora.month:02d}")
    assert retirada["assinatura"] == ASSINATURA


def test_item_cancelado_nao_entra_na_retirada(
    uow, comandas, pagamentos, produto, funcionario, gerente, caixa_aberto
):
    comanda = comandas.abrir_balcao()
    comandas.lancar_item(comanda.id, produto.id, 1)
    cancelado = comandas.lancar_item(comanda.id, produto.id, 5)
    comandas.cancelar_item(cancelado.id, "Lançado errado", PIN_GERENTE)
    comandas.fechar_para_conferencia(comanda.id)
    pagamentos.registrar(
        comanda.id, FormaPagamento.CONSUMO_INTERNO, D(produto.preco),
        traco_assinatura=ASSINATURA, funcionario_consumo_id=funcionario.id,
    )
    nuvem = ClienteDeMemoria()
    agora = datetime.now()
    PublicadorDeMetricas(uow, nuvem, "loja").publicar(agora)

    (retirada,) = _mes(nuvem, agora.year, agora.month)["retiradas"]
    assert [i["quantidade"] for i in retirada["itens"]] == [1]


def test_retirada_antiga_sem_itens_no_documento_continua_valida():
    from gestor_comercial.nuvem.consumo import montar_consumo_do_mes

    r = [{
        "id": 1, "funcionario_id": 1, "nome": "Zé", "em": datetime(2026, 11, 2, 20),
        "valor": D("10"), "quitado": D("0"), "pendente": D("10"), "assinatura": None,
    }]
    assert montar_consumo_do_mes(r, 2026, 11, GERADO)["retiradas"][0]["itens"] == []
