"""O comparativo do Início do dono: o mês até hoje contra os meses anteriores.

Puro (dicionários entram, dicionários saem). O app não soma nem compara dinheiro:
a soma e o `%` vêm prontos daqui.

**O recorte é igual.** Hoje é dia 15: o mês corrente (dias 1 a 15) é comparado
com os dias 1 a 15 de cada mês anterior. Mês inteiro contra mês pela metade
pareceria queda todo dia 1.

Três métricas, as que decidem a saúde da loja: valor vendido, mesas atendidas e
ticket médio. Para as três, mais é melhor.
"""

from __future__ import annotations

import calendar
from datetime import date, datetime
from decimal import Decimal

from gestor_comercial.nuvem.consultor import (
    QUANTIDADE,
    REAIS,
    ZERO,
    _formatar,
    situacao_da_metrica,
    variacao_percentual,
)

ID_DO_COMPARATIVO = "comparativo"
MESES_COMPARADOS = 6  # o corrente e os 5 anteriores


def _meses_atras(mes: date, n: int) -> date:
    indice = mes.year * 12 + (mes.month - 1) - n
    return date(indice // 12, indice % 12 + 1, 1)


def _somar(docs: dict[date, dict], mes: date, ate_dia: int) -> dict:
    ultimo = min(ate_dia, calendar.monthrange(mes.year, mes.month)[1])
    faturamento, vendas, mesas = ZERO, 0, 0
    for dia in range(1, ultimo + 1):
        doc = docs.get(date(mes.year, mes.month, dia))
        if doc is None:
            continue
        faturamento += Decimal(str(doc["faturamento"]))
        vendas += doc["vendas_fechadas"]
        mesas += doc.get("mesas_atendidas", 0)
    if vendas == 0:
        # Mês sem venda no recorte: sem base, e não "R$ 0,00" para comparar.
        return {"faturamento": None, "mesas": None, "ticket_medio": None, "vendas": 0}
    return {
        "faturamento": faturamento,
        "mesas": Decimal(mesas),
        "ticket_medio": faturamento / vendas if vendas else None,
        "vendas": vendas,
    }


_METRICAS = (
    ("faturamento", REAIS),
    ("mesas", QUANTIDADE),
    ("ticket_medio", REAIS),
)


def montar_comparativo(docs: dict[date, dict], hoje: date, gerado_em: datetime) -> dict:
    """`docs`: documento cru de cada dia com movimento, do mês mais antigo até hoje."""
    corrente = hoje.replace(day=1)
    meses = [_meses_atras(corrente, i) for i in range(MESES_COMPARADOS)]  # do mais novo ao mais velho
    somas = {m: _somar(docs, m, hoje.day) for m in meses}
    atual = somas[corrente]

    metricas = []
    for id_, unidade in _METRICAS:
        anteriores = []
        for m in meses[1:]:
            antes = somas[m][id_]
            anteriores.append(
                {
                    "mes": f"{m.year}-{m.month:02d}",
                    "valor": _formatar(antes, unidade),
                    "variacao_pct": variacao_percentual(atual[id_], antes),
                    # Recorte igual, então o volume É comparável: em_andamento=False.
                    "situacao": situacao_da_metrica(atual[id_], antes, "MAIOR", True, False),
                }
            )
        metricas.append({"id": id_, "unidade": unidade, "atual": _formatar(atual[id_], unidade), "anteriores": anteriores})

    return {
        "tipo": "COMPARATIVO",
        "gerado_em": gerado_em.isoformat(timespec="seconds"),
        "mes": f"{corrente.year}-{corrente.month:02d}",
        "ate_dia": hoje.day,
        "metricas": metricas,
    }
