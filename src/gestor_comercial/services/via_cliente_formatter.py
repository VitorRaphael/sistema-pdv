"""Formatador da via do cliente do Totem (Modo A — pague no caixa).

Puro, como `recibo_formatter.py` e `formatador_cupom.py`: recebe dados já lidos
e devolve `Documento` pronto para a impressora térmica em 58 mm (32 col) ou
80 mm (48 col).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from gestor_comercial.hardware.impressora_escpos import BlocoTexto, Documento
from gestor_comercial.services import formatador_cupom as cupom
from gestor_comercial.services.dinheiro import dinheiro

INSTRUCAO_PAGAMENTO = "PAGUE NO CAIXA"
AVISO_NAO_FISCAL = "COMPROVANTE SEM VALOR FISCAL"


@dataclass(frozen=True, slots=True)
class ItemViaCliente:
    """Uma linha do pedido impresso na via do cliente."""

    quantidade: int
    nome: str
    observacao: str | None = None


def montar_via_cliente(
    *,
    nome_loja: str | None,
    numero: str,
    quando: datetime,
    itens: Sequence[ItemViaCliente],
    total: Decimal,
    largura: int,
) -> Documento:
    """Monta o cupom da via do cliente com destaque no número do pedido."""
    documento: Documento = []
    loja = (nome_loja or "").strip()
    if loja:
        for linha in cupom.quebrar(loja, largura):
            documento.append(BlocoTexto(linha, negrito=True, centralizado=True))
    documento.append(BlocoTexto(cupom.separador(largura)))

    documento.append(BlocoTexto("PEDIDO", negrito=True, centralizado=True, ampliado=True))
    documento.append(BlocoTexto(numero, negrito=True, centralizado=True, ampliado=True))
    documento.append(BlocoTexto(cupom.data_hora(quando)))
    documento.append(BlocoTexto(cupom.separador(largura)))

    for item in itens:
        texto_item = f"{item.quantidade}x {item.nome}"
        for linha in cupom.quebrar(texto_item, largura):
            documento.append(BlocoTexto(linha))
        for linha_obs in cupom.linha_secundaria(item.observacao, largura, prefixo="   obs: "):
            documento.append(BlocoTexto(linha_obs))

    documento.append(BlocoTexto(cupom.separador(largura)))
    documento.append(
        BlocoTexto(
            cupom.duas_colunas("TOTAL", f"R$ {cupom.moeda(dinheiro(total))}", largura),
            negrito=True,
        )
    )
    documento.append(BlocoTexto(cupom.separador(largura)))
    documento.append(BlocoTexto(INSTRUCAO_PAGAMENTO, negrito=True, centralizado=True))
    documento.append(BlocoTexto(AVISO_NAO_FISCAL, centralizado=True))
    return documento
