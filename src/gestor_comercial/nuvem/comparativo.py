"""O comparativo do Início (card "Visão Geral"): o mês até hoje contra cada um dos 3 meses anteriores.

Puro (dicionários entram, dicionários saem). O app não soma nem compara dinheiro:
as somas e os `%` vêm prontos daqui.

**O recorte é igual.** Hoje é dia 15: o mês corrente (dias 1 a 15) é comparado com os
dias 1 a 15 de cada um dos 3 meses anteriores, mês a mês (sem média). Mês inteiro contra
mês pela metade pareceria queda todo dia 1. O recorte pode ter 1 dia, 3, 7, 15: quem
decide é o calendário.

Três métricas (decisão do Vitor, 2026-11-02): **Vendas** (valor vendido), **Produto mais
vendido** (só o nome e a quantidade de cada mês, sem %) e **Ticket médio**.

**A variação** é (mês corrente - mês anterior) / mês anterior, em %. Sem faixa de
tolerância, por decisão do dono: acima de zero melhorou, abaixo piorou, exatamente zero é
igual. Atenção (medido em `tools/backtest_comparativo.py`, dados de teste gerados): com
poucos dias e com composição diferente de dias da semana, essa variação oscila muito.
"""

from __future__ import annotations

import calendar
from datetime import date, datetime
from decimal import Decimal

from gestor_comercial.nuvem.consultor import (
    IGUAL,
    MELHOROU,
    PIOROU,
    REAIS,
    SEM_BASE,
    ZERO,
    _formatar,
    variacao_percentual,
)

ID_DO_COMPARATIVO = "comparativo"
MESES_COMPARADOS = 4  # o corrente e os 3 anteriores


def _meses_atras(mes: date, n: int) -> date:
    indice = mes.year * 12 + (mes.month - 1) - n
    return date(indice // 12, indice % 12 + 1, 1)


def _somar(docs: dict[date, dict], mes: date, ate_dia: int) -> dict:
    """Os dias 1..`ate_dia` do mês: valor vendido, vendas, ticket médio e o produto líder."""
    ultimo = min(ate_dia, calendar.monthrange(mes.year, mes.month)[1])
    faturamento, vendas = ZERO, 0
    produtos: dict[str, tuple[int, Decimal]] = {}
    for dia in range(1, ultimo + 1):
        doc = docs.get(date(mes.year, mes.month, dia))
        if doc is None:
            continue
        faturamento += Decimal(str(doc["faturamento"]))
        vendas += doc["vendas_fechadas"]
        for linha in doc.get("por_produto") or []:
            quantidade, valor = produtos.get(linha["produto"], (0, ZERO))
            produtos[linha["produto"]] = (quantidade + int(linha["quantidade"]), valor + Decimal(str(linha["faturamento"])))
    if vendas == 0:
        # Mês sem venda no recorte: sem base, e não "R$ 0,00" para comparar.
        return {"faturamento": None, "ticket_medio": None, "mais_vendido": None}
    return {
        "faturamento": faturamento,
        "ticket_medio": faturamento / vendas,
        "mais_vendido": _lider(produtos),
    }


def _lider(produtos: dict[str, tuple[int, Decimal]]) -> dict | None:
    """O produto mais vendido por QUANTIDADE; empate vai a quem faturou mais, depois à ordem alfabética
    (determinístico: o card não pode trocar de nome entre duas atualizações)."""
    if not produtos:
        return None
    nome, (quantidade, _) = min(produtos.items(), key=lambda kv: (-kv[1][0], -kv[1][1], kv[0]))
    return {"produto": nome, "quantidade": quantidade}


def _situacao(pct: str | None) -> str:
    """Sem faixa de tolerância (decisão do Vitor): acima de zero melhorou, abaixo piorou."""
    if pct is None:
        return SEM_BASE
    valor = Decimal(pct)
    return MELHOROU if valor > ZERO else PIOROU if valor < ZERO else IGUAL


def montar_comparativo(docs: dict[date, dict], hoje: date, gerado_em: datetime) -> dict:
    """`docs`: documento cru de cada dia com movimento, do mês mais antigo até hoje."""
    corrente = hoje.replace(day=1)
    meses = [_meses_atras(corrente, i) for i in range(MESES_COMPARADOS)]  # do mais novo ao mais velho
    somas = {m: _somar(docs, m, hoje.day) for m in meses}
    atual = somas[corrente]

    metricas = []
    for id_ in ("faturamento", "mais_vendido", "ticket_medio"):
        if id_ == "mais_vendido":
            metricas.append(
                {
                    "id": id_,
                    "unidade": "PRODUTO",
                    "atual": atual[id_],
                    "anteriores": [{"mes": f"{m.year}-{m.month:02d}", "valor": somas[m][id_]} for m in meses[1:]],
                }
            )
            continue
        anteriores = []
        for m in meses[1:]:
            antes = somas[m][id_]
            pct = variacao_percentual(atual[id_], antes)
            anteriores.append(
                {"mes": f"{m.year}-{m.month:02d}", "valor": _formatar(antes, REAIS), "variacao_pct": pct, "situacao": _situacao(pct)}
            )
        metricas.append({"id": id_, "unidade": REAIS, "atual": _formatar(atual[id_], REAIS), "anteriores": anteriores})

    return {
        "tipo": "COMPARATIVO",
        "gerado_em": gerado_em.isoformat(timespec="seconds"),
        "mes": f"{corrente.year}-{corrente.month:02d}",
        "ate_dia": hoje.day,
        "metricas": metricas,
    }
