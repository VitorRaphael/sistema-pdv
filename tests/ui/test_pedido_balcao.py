"""Venda sem mesa tem uma porta só: "+ Pedido Balcão".

Até 2026-09-22 o cabeçalho de Mesas tinha dois botões ("Balcão" e
"+ Nova comanda") ligados ao mesmo `_abrir_balcao`. Dois nomes para uma ação
só fazem o operador parar e pensar qual é o certo — e no balcão não há tempo
para isso.
"""

from __future__ import annotations

from PySide6.QtWidgets import QPushButton

from gestor_comercial.ui.views.mesas_view import MesasView


def test_cabecalho_tem_so_o_botao_pedido_balcao(qapp, comandas):
    view = MesasView(comandas)
    textos = [b.text() for b in view.findChildren(QPushButton)]

    assert "+  Pedido Balcão" in textos
    assert "Balcão" not in textos
    assert "+  Nova comanda" not in textos
    assert view._botao_pedido_balcao.property("variante") == "primario"


def test_pedido_balcao_abre_comanda_sem_mesa(qapp, comandas, gerente, caixa_aberto):
    view = MesasView(comandas)
    abertas = []
    view.comanda_aberta.connect(abertas.append)

    view._botao_pedido_balcao.click()

    assert len(abertas) == 1
    assert abertas[0].mesa_id is None


def test_comanda_do_totem_aparece_na_lista_e_abre_ao_clicar(
    qapp, uow, comandas, gerente, caixa_aberto
):
    """T8: pedido do totem aparece como 'TOTEM T-001 · aguardando pagamento' e é clicável."""
    import uuid
    from decimal import Decimal
    from PySide6.QtWidgets import QLabel

    from gestor_comercial.domain.categoria import Categoria
    from gestor_comercial.domain.produto import Produto
    from gestor_comercial.services.comanda_service import ItemParaLancar

    cat = uow.categorias.salvar(Categoria(nome="Lanches", ativo=True))
    prod = uow.produtos.salvar(
        Produto(nome="X-Burger", preco=Decimal("20.00"), categoria_id=cat.id, ativo=True)
    )
    uow.commit()

    criado = comandas.criar_pedido_totem([ItemParaLancar(prod.id, 1)], str(uuid.uuid4()))

    view = MesasView(comandas)
    abertas = []
    view.comanda_aberta.connect(abertas.append)
    view.carregar_mesas()

    textos = [lbl.text() for lbl in view.findChildren(QLabel)]
    assert any("TOTEM T-001 · aguardando pagamento" in t for t in textos), textos

    botao_totem = next(
        b
        for b in view.findChildren(QPushButton)
        if b.objectName() == f"comandaBalcao-{criado.comanda.id}"
    )
    botao_totem.click()

    assert len(abertas) == 1
    assert abertas[0].id == criado.comanda.id


def test_mesa_detalhe_totem_nao_pago_desliga_envio_e_sai_sem_pergunta(
    qapp, uow, comandas, cardapio, impressao, funcionarios, gerente, caixa_aberto
):
    """F2a: comanda TOTEM não paga mostra 'Aguardando pagamento', desliga envio/atalhos e sai sem pergunta."""
    import uuid
    from decimal import Decimal

    from gestor_comercial.domain.categoria import Categoria
    from gestor_comercial.domain.produto import Produto
    from gestor_comercial.services.comanda_service import ItemParaLancar
    from gestor_comercial.ui.views.mesa_detalhe_view import MesaDetalheView

    cat = uow.categorias.salvar(Categoria(nome="Lanches", ativo=True))
    prod = uow.produtos.salvar(
        Produto(nome="X-Burger", preco=Decimal("20.00"), categoria_id=cat.id, ativo=True)
    )
    uow.commit()

    criado = comandas.criar_pedido_totem([ItemParaLancar(prod.id, 1)], str(uuid.uuid4()))

    tela = MesaDetalheView(comandas, cardapio, impressao, funcionarios)
    tela.carregar_comanda(criado.comanda)

    assert tela._cartao_pendentes._titulo.text() == "Aguardando pagamento"
    assert not tela._botao_enviar.isEnabled()
    assert not tela._atalho_enviar_f5.isEnabled()
    assert not tela._atalho_enviar_ctrl_enter.isEnabled()
    assert tela.possui_itens_pendentes() is False
    saiu: list[bool] = []
    tela.tentar_sair(lambda: saiu.append(True))
    assert saiu == [True]


def test_botao_totem_filtra_o_painel_so_para_pedidos_do_totem(
    qapp, uow, comandas, gerente, caixa_aberto
):
    """O PDV ganha o atalho "Totem N" que o app do atendente já tem."""
    view = MesasView(comandas)
    assert view._botao_totem.text() == "Totem  0"

    view._botao_totem.click()
    assert view._so_totem is True
    assert view._botao_totem.property("ativo") == "true"
    assert view._titulo_comandas.text() == "TOTEM · AGUARDANDO PAGAMENTO"

    view._botao_totem.click()
    assert view._so_totem is False
    assert view._titulo_comandas.text() == "COMANDAS ATIVAS"
