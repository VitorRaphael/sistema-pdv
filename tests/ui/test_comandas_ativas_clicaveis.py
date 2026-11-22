"""A1-08: a comanda de mesa na lista "COMANDAS ATIVAS" abre com um clique, como a de balcão."""

from __future__ import annotations

import pytest
from PySide6.QtCore import Qt
from PySide6.QtTest import QTest
from PySide6.QtWidgets import QWidget

from gestor_comercial.domain.mesa import Mesa
from gestor_comercial.ui.views.mesas_view import MesasView


@pytest.fixture
def salao(qapp, comandas, gerente, produto, caixa_aberto, uow):
    mesa = uow.mesas.salvar(Mesa(numero=7))
    comanda = comandas.abrir_por_mesa(mesa.id)
    comandas.lancar_item(comanda.id, produto.id, 1)
    view = MesasView(comandas)
    view.resize(1030, 700)
    view.show()
    view.carregar_mesas()
    yield view, comanda
    view.deleteLater()


def _linhas_da_lista(view: MesasView) -> list[QWidget]:
    return [
        w for w in view.findChildren(QWidget, "comandaAtivaLinha")
    ]


def test_clicar_na_comanda_de_mesa_da_lista_abre_a_comanda(salao):
    view, comanda = salao
    abertas = []
    view.comanda_aberta.connect(abertas.append)
    linhas = _linhas_da_lista(view)
    assert len(linhas) == 1

    QTest.mouseClick(linhas[0], Qt.MouseButton.LeftButton)

    assert [c.id for c in abertas] == [comanda.id]
