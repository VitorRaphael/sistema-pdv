"""Tela inicial do PDV: a grade de mesas, no desenho do mockup do Vitor.

Só o que importa para escolher uma mesa:

* **cabeçalho** (um cartão branco) — "Mesas" e o nome do turno ao centro, os
  filtros TODAS / LIVRES / OCUPADAS logo abaixo, um divisor e o botão "Totem N"
  (e "Balcão N", quando há comanda de balcão em andamento), e o "+ Pedido Balcão"
  no canto direito;
* **a grade** — cada mesa é um cartão com o número e se está livre ou ocupada.
  Nada de valor: o dinheiro mora na comanda, não na grade.

O painel da direita ("Em aberto no salão" e "Comandas ativas") saiu. As comandas
sem mesa — pedidos do totem e comandas de balcão — continuam a um toque, pelos
botões do cabeçalho, que abrem `ComandasSemMesaDialog`. A mesa deixou de ter o
estado "fechando": ou está livre, ou está ocupada.
"""

from __future__ import annotations

from dataclasses import dataclass

from PySide6.QtCore import QEasingCurve, QEvent, QRectF, Qt, QVariantAnimation, Signal
from PySide6.QtGui import QColor, QEnterEvent, QMouseEvent, QPainter, QPaintEvent, QPen
from PySide6.QtWidgets import (
    QDialog,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QVBoxLayout,
    QWidget,
)

from gestor_comercial.core.resilience import nao_deixa_escapar
from gestor_comercial.domain.comanda import Comanda
from gestor_comercial.domain.enums import StatusMesa
from gestor_comercial.domain.mesa import Mesa
from gestor_comercial.services.comanda_service import ComandaService
from gestor_comercial.services.exceptions import (
    NaoAutorizadoError,
    RecursoNaoEncontradoError,
    RegraDeNegocioError,
)
from gestor_comercial.ui.formatacao import formatar_reais
from gestor_comercial.ui.widgets.cartao_clicavel import CartaoClicavel
from gestor_comercial.ui.widgets.comandas_sem_mesa_dialog import ComandasSemMesaDialog, LinhaSemMesa
from gestor_comercial.ui.widgets.estilo import aplicar_propriedade
from gestor_comercial.ui.widgets.layout_utils import limpar_layout
from gestor_comercial.ui.widgets.molde_com_sombra import MoldeComSombra
from gestor_comercial.ui.widgets.modais import executar_modal

_ESPACAMENTO = 14
COLUNAS_DA_GRADE = 10

_FILTROS = ("todas", "livres", "ocupadas")
_ROTULOS_FILTRO = {"todas": "TODAS", "livres": "LIVRES", "ocupadas": "OCUPADAS"}
_ROTULOS_TAG = {"livre": "LIVRE", "ocupada": "OCUPADA"}


@dataclass
class _ResumoMesa:
    """Snapshot de uma mesa pronto pra UI: status (`livre`/`ocupada`).

    Sem valor e sem nome: a grade só diz quem está livre e quem está ocupada."""

    mesa: Mesa
    status: str


class _CartaoMesa(CartaoClicavel):
    """Card clicável de uma mesa. É um `QFrame` (não `QPushButton`, como antes)
    porque uma mesa ocupada tem linhas com tamanhos/pesos/cores diferentes
    (número grande, tag de status colorida): um único texto de `QPushButton`
    não estiliza isso via QSS."""

    LARGURA_MINIMA_PX = 64
    # A altura é a do card MAIS CHEIO — mesa ocupada mostra três linhas
    # (número, tag e atendente) contra as duas da mesa livre. Com a política
    # `Fixed` o cartão vale o piso, e se o piso for menor que o `sizeHint` a
    # última linha é cortada ao meio pela borda (o defeito do §9.1).
    #
    # O número é medido, não chutado, e `test_mesas_ocupadas_em_vermelho.py`
    # cobra o invariável (nenhum card menor que o próprio `sizeHint`): se uma
    # fonte ou um tamanho do QSS mudar, quem avisa é a suíte, e não o balcão.
    ALTURA_PX = 72

    def __init__(self, resumo: _ResumoMesa, parent: QWidget | None = None) -> None:
        super().__init__(raio=12, parent=parent)
        self.setProperty("variante", "mesa")
        self.setProperty("ocupada", "true" if resumo.status != "livre" else "false")
        self.setMinimumSize(self.LARGURA_MINIMA_PX, self.ALTURA_PX)
        self.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)

        layout = QVBoxLayout(self)
        layout.setContentsMargins(6, 6, 6, 6)
        layout.setSpacing(2)
        layout.addStretch()

        numero = QLabel(str(resumo.mesa.numero))
        numero.setObjectName("mesaCartaoNumero")
        numero.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(numero)

        tag = QLabel(_ROTULOS_TAG[resumo.status])
        tag.setObjectName("mesaCartaoTag")
        tag.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(tag)

        layout.addStretch()


class MesasView(QWidget):
    """O cabeçalho (título, filtros, Totem/Balcão, Pedido Balcão) e a grade de mesas.

    Emite `comanda_aberta` ao abrir uma comanda."""

    comanda_aberta = Signal(object)

    def __init__(self, comanda_service: ComandaService, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self._comanda_service = comanda_service
        self._resumos: list[_ResumoMesa] = []
        self._filtro_atual = "todas"
        self._identidade = ""

        self._montar_layout()
        self.carregar_mesas()

    # ------------------------------------------------------------------
    # Montagem
    # ------------------------------------------------------------------

    def _montar_layout(self) -> None:
        coluna = QVBoxLayout(self)
        coluna.setContentsMargins(0, 0, 0, 0)
        coluna.setSpacing(-8)  # as folgas das sombras já separam os cartões
        coluna.addWidget(MoldeComSombra(self._montar_cabecalho()))

        self._label_erro = QLabel("")
        self._label_erro.setObjectName("labelErro")
        self._label_erro.setVisible(False)
        coluna.addWidget(self._label_erro)

        coluna.addWidget(MoldeComSombra(self._montar_container_grade()), 1)

    def _mostrar_erro(self, texto: str) -> None:
        # Escondido quando vazio: um rótulo vazio ainda ganha o espaçamento
        # do layout e abria um vão entre o cabeçalho e a grade.
        self._label_erro.setText(texto)
        self._label_erro.setVisible(bool(texto))

    def _montar_cabecalho(self) -> QWidget:
        cartao = QFrame()
        cartao.setObjectName("mesasCabecalho")
        coluna = QVBoxLayout(cartao)
        coluna.setContentsMargins(28, 30, 28, 30)
        coluna.setSpacing(16)

        # Três colunas: as duas laterais esticam igual, e o título fica no meio
        # da faixa, com o botão "+ Pedido Balcão" no canto direito.
        topo = QGridLayout()
        topo.setContentsMargins(0, 0, 0, 0)
        topo.setColumnStretch(0, 1)
        topo.setColumnStretch(2, 1)
        bloco = QVBoxLayout()
        bloco.setSpacing(2)
        titulo = QLabel("Mesas")
        titulo.setObjectName("mesasTitulo")
        titulo.setAlignment(Qt.AlignmentFlag.AlignCenter)
        bloco.addWidget(titulo)
        self._label_legenda = QLabel("")
        self._label_legenda.setObjectName("mesasSubtitulo")
        self._label_legenda.setAlignment(Qt.AlignmentFlag.AlignCenter)
        bloco.addWidget(self._label_legenda)
        topo.addLayout(bloco, 0, 1)

        # Único ponto de entrada da venda sem mesa (ver
        # `ComandaService.abrir_balcao`, que reaproveita a comanda de balcão
        # ainda vazia em vez de empilhar outra).
        self._botao_pedido_balcao = QPushButton("+  Pedido Balcão")
        self._botao_pedido_balcao.setObjectName("btn-pedido-balcao")
        self._botao_pedido_balcao.setProperty("variante", "primario")
        self._botao_pedido_balcao.setCursor(Qt.CursorShape.PointingHandCursor)
        self._botao_pedido_balcao.clicked.connect(self._abrir_balcao)
        topo.addWidget(self._botao_pedido_balcao, 0, 2, Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignTop)
        coluna.addLayout(topo)

        coluna.addLayout(self._montar_filtros())
        return cartao

    def _montar_filtros(self) -> QHBoxLayout:
        linha = QHBoxLayout()
        linha.setSpacing(8)
        linha.addStretch()
        self._botoes_filtro: dict[str, QPushButton] = {}
        for chave in _FILTROS:
            botao = QPushButton(_ROTULOS_FILTRO[chave])
            botao.setProperty("variante", "filtro-pill")
            botao.setCursor(Qt.CursorShape.PointingHandCursor)
            botao.clicked.connect(lambda _checked=False, f=chave: self._selecionar_filtro(f))
            linha.addWidget(botao)
            self._botoes_filtro[chave] = botao

        divisor = QFrame()
        divisor.setObjectName("mesasDivisorFiltros")
        divisor.setFixedSize(1, 22)
        linha.addSpacing(6)
        linha.addWidget(divisor)
        linha.addSpacing(6)

        self._botao_totem = QPushButton("Totem  0")
        self._botao_totem.setObjectName("btn-totem-aguardando")
        self._botao_totem.setProperty("variante", "filtro-pill")
        self._botao_totem.setCursor(Qt.CursorShape.PointingHandCursor)
        self._botao_totem.setToolTip("Pedidos do totem aguardando pagamento")
        self._botao_totem.clicked.connect(self._abrir_totem)
        linha.addWidget(self._botao_totem)

        # Só aparece quando há comanda de balcão em andamento: sem ela o botão
        # seria uma lista vazia ocupando lugar no cabeçalho.
        self._botao_balcao = QPushButton("Balcão  0")
        self._botao_balcao.setObjectName("btn-balcao-em-andamento")
        self._botao_balcao.setProperty("variante", "filtro-pill")
        self._botao_balcao.setCursor(Qt.CursorShape.PointingHandCursor)
        self._botao_balcao.setToolTip("Comandas de balcão em andamento")
        self._botao_balcao.clicked.connect(self._abrir_balcoes)
        self._botao_balcao.setVisible(False)
        linha.addWidget(self._botao_balcao)
        linha.addStretch()
        return linha

    def _montar_container_grade(self) -> QWidget:
        container = QFrame()
        container.setObjectName("mesasContainer")
        layout_container = QVBoxLayout(container)
        layout_container.setContentsMargins(22, 22, 22, 22)

        # Seis fileiras de dez (as sessenta mesas do salão): dez colunas FIXAS,
        # e as fileiras dividem a altura entre si, então os cartões preenchem
        # o quadro. Passando de sessenta mesas, o quadro rola na vertical.
        conteudo_scroll = QWidget()
        conteudo_scroll.setObjectName("mesasGradeConteudo")
        self._grade = QGridLayout(conteudo_scroll)
        self._grade.setContentsMargins(0, 0, 0, 0)
        self._grade.setSpacing(_ESPACAMENTO)

        scroll = QScrollArea()
        scroll.setObjectName("mesasGradeScroll")
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        scroll.setWidget(conteudo_scroll)
        layout_container.addWidget(scroll)
        return container

    # ------------------------------------------------------------------
    # Dados
    # ------------------------------------------------------------------

    def definir_identidade(self, rotulo: str) -> None:
        """O nome do turno ("Caixa Turno - Manhã"), que vai embaixo de "Mesas"."""
        self._identidade = rotulo
        self._atualizar_legenda()

    def carregar_mesas(self) -> None:
        self._resumos = [self._montar_resumo(mesa) for mesa in self._comanda_service.listar_mesas()]
        self._atualizar_legenda()
        self._atualizar_filtros()
        self._atualizar_botoes_sem_mesa()
        self._reorganizar_grade()

    @staticmethod
    def _montar_resumo(mesa: Mesa) -> _ResumoMesa:
        return _ResumoMesa(mesa=mesa, status="ocupada" if mesa.status is StatusMesa.OCUPADA else "livre")

    def _atualizar_legenda(self) -> None:
        if self._identidade:
            self._label_legenda.setText(self._identidade)
            return
        ocupadas = sum(1 for r in self._resumos if r.status != "livre")
        self._label_legenda.setText(f"{len(self._resumos)} mesas · {ocupadas} em atendimento")

    def _atualizar_filtros(self) -> None:
        contagens = {
            "todas": len(self._resumos),
            "livres": sum(1 for r in self._resumos if r.status == "livre"),
            "ocupadas": sum(1 for r in self._resumos if r.status == "ocupada"),
        }
        for chave, botao in self._botoes_filtro.items():
            botao.setText(f"{_ROTULOS_FILTRO[chave]}  {contagens[chave]}")
            aplicar_propriedade(botao, "ativo", "true" if chave == self._filtro_atual else "false")

    def _comandas_sem_mesa(self) -> tuple[list[Comanda], list[Comanda]]:
        """(pedidos do totem, comandas de balcão) em andamento, com itens."""
        todas = self._comanda_service.listar_comandas_balcao_ativas()
        return (
            [c for c in todas if c.origem == "TOTEM"],
            [c for c in todas if c.origem != "TOTEM"],
        )

    def _atualizar_botoes_sem_mesa(self) -> None:
        do_totem, do_balcao = self._comandas_sem_mesa()
        self._botao_totem.setText(f"Totem  {len(do_totem)}")
        self._botao_balcao.setText(f"Balcão  {len(do_balcao)}")
        self._botao_balcao.setVisible(bool(do_balcao))

    # ------------------------------------------------------------------
    # Filtro + grade
    # ------------------------------------------------------------------

    def _selecionar_filtro(self, filtro: str) -> None:
        self._filtro_atual = filtro
        self._atualizar_filtros()
        self._reorganizar_grade()

    def _resumos_filtrados(self) -> list[_ResumoMesa]:
        if self._filtro_atual == "livres":
            return [r for r in self._resumos if r.status == "livre"]
        if self._filtro_atual == "ocupadas":
            return [r for r in self._resumos if r.status == "ocupada"]
        return self._resumos

    def _reorganizar_grade(self) -> None:
        limpar_layout(self._grade)
        for linha in range(self._grade.rowCount()):
            self._grade.setRowStretch(linha, 0)
        for indice, resumo in enumerate(self._resumos_filtrados()):
            cartao = _CartaoMesa(resumo)
            cartao.clicado.connect(lambda m=resumo.mesa: self._abrir_mesa(m))
            linha, coluna = divmod(indice, COLUNAS_DA_GRADE)
            self._grade.addWidget(cartao, linha, coluna)
        for coluna in range(COLUNAS_DA_GRADE):
            self._grade.setColumnStretch(coluna, 1)
        for linha in range(-(-len(self._resumos_filtrados()) // COLUNAS_DA_GRADE)):
            self._grade.setRowStretch(linha, 1)

    # ------------------------------------------------------------------
    # Ações
    # ------------------------------------------------------------------

    def _abrir_mesa(self, mesa: Mesa) -> None:
        self._mostrar_erro("")
        try:
            comanda = self._comanda_service.abrir_por_mesa(mesa.id)
        except (RegraDeNegocioError, RecursoNaoEncontradoError, NaoAutorizadoError) as erro:
            self._mostrar_erro(str(erro))
            return
        self.carregar_mesas()
        self.comanda_aberta.emit(comanda)

    def _abrir_balcao(self) -> None:
        self._mostrar_erro("")
        try:
            comanda = self._comanda_service.abrir_balcao()
        except (RegraDeNegocioError, RecursoNaoEncontradoError, NaoAutorizadoError) as erro:
            self._mostrar_erro(str(erro))
            return
        self.comanda_aberta.emit(comanda)

    def _abrir_totem(self) -> None:
        do_totem, _ = self._comandas_sem_mesa()
        linhas = [
            LinhaSemMesa(
                comanda=c,
                rotulo=f"TOTEM {c.numero_totem or f'T-{c.id:03d}'} · aguardando pagamento",
                total=formatar_reais(self._comanda_service.calcular_total(c.id)),
            )
            for c in do_totem
        ]
        self._listar_sem_mesa("Pedidos do totem", linhas)

    def _abrir_balcoes(self) -> None:
        _, do_balcao = self._comandas_sem_mesa()
        linhas = [
            LinhaSemMesa(
                comanda=c,
                rotulo=f"Balcão #{c.id}",
                total=formatar_reais(self._comanda_service.calcular_total(c.id)),
            )
            for c in do_balcao
        ]
        self._listar_sem_mesa("Comandas do balcão", linhas)

    def _listar_sem_mesa(self, titulo: str, linhas: list[LinhaSemMesa]) -> None:
        modal = ComandasSemMesaDialog(titulo, linhas, self)
        if executar_modal(modal) == QDialog.DialogCode.Accepted and modal.escolhida is not None:
            self.comanda_aberta.emit(modal.escolhida)
