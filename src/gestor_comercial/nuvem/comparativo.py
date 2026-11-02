"""O comparativo do Início do dono: o mês até hoje contra os meses anteriores.

Puro (dicionários entram, dicionários saem). O app não soma nem compara dinheiro:
a soma e o `%` vêm prontos daqui.

**O recorte é igual.** Hoje é dia 15: o mês corrente (dias 1 a 15) é comparado
com os dias 1 a 15 de cada mês anterior. Mês inteiro contra mês pela metade
pareceria queda todo dia 1.

Três métricas, as que decidem a saúde da loja: valor vendido, mesas atendidas e
ticket médio. Para as três, mais é melhor.

**A base de comparação (`base`), decidida em 2026-11-02 com o Diretor Financeiro.** O mês
corrente é medido contra a MÉDIA DOS ÚLTIMOS 3 MESES, e não contra cada mês solto, e a média
é ALINHADA PELO DIA DA SEMANA: o esperado de cada dia do mês corrente é a média daquele dia
da semana nos meses anteriores. Critério financeiro: ajuste de calendário (dia útil / dia da
semana) é prática padrão de séries de varejo, e no backtest (`tools/backtest_comparativo.py`,
dados de teste gerados) ele derrubou o erro de ~19-25% para ~9-11%; janelas de 2 e 3 meses
venceram 6 meses e o histórico todo. Regras de borda, todas MEDIDAS naquele backtest e a
repetir com o histórico real: sem % antes do dia 7 (erro de ~20-27% no dia 2), neutra entre os
dias 7 e 13, faixa neutra de ±15% (±10% dava alarme falso em 25-50% dos meses normais) e
cor só do dia 14 em diante.
"""

from __future__ import annotations

import calendar
from datetime import date, datetime
from decimal import Decimal

from gestor_comercial.nuvem.consultor import (
    IGUAL,
    MELHOROU,
    PIOROU,
    QUANTIDADE,
    REAIS,
    SEM_BASE,
    ZERO,
    _formatar,
    situacao_da_metrica,
    variacao_percentual,
)

ID_DO_COMPARATIVO = "comparativo"
MESES_COMPARADOS = 6  # o corrente e os 5 anteriores

MESES_NA_MEDIA = 3  # janela móvel da média (backtest: 2 e 3 meses vencem 6 e o histórico todo)
MINIMO_DE_MESES = 2  # com 1 mês só há o valor; com 0, nada
DIA_DO_PRIMEIRO_PERCENTUAL = 7  # antes disso a amostra é pequena demais (erro de ~20-27% no dia 2)
DIA_DA_COR = 14  # do dia 7 ao 13 a porcentagem aparece, mas sem alarme
FAIXA_NEUTRA_PCT = Decimal("15")  # ±10% dava alarme falso em 25-50% dos meses sem mudança real

MOTIVO_SEM_HISTORICO = "SEM_HISTORICO"
MOTIVO_POUCO_HISTORICO = "POUCO_HISTORICO"
MOTIVO_POUCOS_DIAS = "POUCOS_DIAS"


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


def _mes_usavel(docs: dict[date, dict], mes: date, primeiro_dia_com_venda: date | None) -> bool:
    """Tem movimento e NÃO é o mês em que a loja começou no meio (dias sem venda de antes da
    abertura contariam como zero e puxariam a média para baixo)."""
    if not any(d.year == mes.year and d.month == mes.month for d in docs):
        return False
    if primeiro_dia_com_venda is not None and (primeiro_dia_com_venda.year, primeiro_dia_com_venda.month) == (mes.year, mes.month):
        return primeiro_dia_com_venda.day <= 3
    return True


def _esperado_alinhado(docs: dict[date, dict], corrente: date, ate_dia: int) -> tuple[int, dict]:
    """O que os últimos meses esperariam dos dias 1..`ate_dia` do mês corrente, dia da semana a dia da semana.

    Dia sem documento conta como zero (loja fechada, ex.: segunda), por isso o alinhamento é
    por dia da semana e não por número do dia. Devolve (meses usados, esperado por métrica).
    """
    primeiro = min(docs) if docs else None
    anteriores = [
        m
        for m in (_meses_atras(corrente, i) for i in range(1, MESES_NA_MEDIA + 1))
        if _mes_usavel(docs, m, primeiro)
    ]
    if not anteriores:
        return 0, {}
    por_semana: dict[int, list[tuple[Decimal, int, int]]] = {i: [] for i in range(7)}
    for mes in anteriores:
        for dia in range(1, calendar.monthrange(mes.year, mes.month)[1] + 1):
            quando = date(mes.year, mes.month, dia)
            doc = docs.get(quando)
            valores = (
                (Decimal(str(doc["faturamento"])), doc["vendas_fechadas"], doc.get("mesas_atendidas", 0))
                if doc is not None
                else (ZERO, 0, 0)
            )
            por_semana[quando.weekday()].append(valores)
    faturamento, vendas, mesas = ZERO, ZERO, ZERO
    for dia in range(1, ate_dia + 1):
        amostra = por_semana[date(corrente.year, corrente.month, dia).weekday()]
        n = len(amostra)
        faturamento += sum((a[0] for a in amostra), ZERO) / n
        vendas += Decimal(sum(a[1] for a in amostra)) / n
        mesas += Decimal(sum(a[2] for a in amostra)) / n
    return len(anteriores), {
        "faturamento": faturamento,
        "mesas": mesas,
        "ticket_medio": faturamento / vendas if vendas else None,
    }


def _base(id_: str, unidade: str, atual, meses: int, esperado: dict, dia: int) -> dict:
    """O bloco `base` de uma métrica: a média alinhada, a % e o que a tela pode mostrar dela."""
    if meses == 0:
        return {"meses": 0, "valor": None, "variacao_pct": None, "situacao": SEM_BASE, "motivo": MOTIVO_SEM_HISTORICO}
    previsto = esperado.get(id_)
    base = {"meses": meses, "valor": _formatar(previsto, unidade), "variacao_pct": None, "situacao": SEM_BASE, "motivo": None}
    if meses < MINIMO_DE_MESES:
        base["motivo"] = MOTIVO_POUCO_HISTORICO
        return base
    if dia < DIA_DO_PRIMEIRO_PERCENTUAL:
        base["motivo"] = MOTIVO_POUCOS_DIAS
        return base
    pct = variacao_percentual(atual, previsto)
    base["variacao_pct"] = pct
    if pct is None:
        return base
    valor = Decimal(pct)
    if dia < DIA_DA_COR or abs(valor) <= FAIXA_NEUTRA_PCT:
        base["situacao"] = IGUAL
    else:
        base["situacao"] = MELHOROU if valor > ZERO else PIOROU
    return base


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
    meses_na_media, esperado = _esperado_alinhado(docs, corrente, hoje.day)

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
        metricas.append(
            {
                "id": id_,
                "unidade": unidade,
                "atual": _formatar(atual[id_], unidade),
                "base": _base(id_, unidade, atual[id_], meses_na_media, esperado, hoje.day),
                "anteriores": anteriores,
            }
        )

    return {
        "tipo": "COMPARATIVO",
        "gerado_em": gerado_em.isoformat(timespec="seconds"),
        "mes": f"{corrente.year}-{corrente.month:02d}",
        "ate_dia": hoje.day,
        "metricas": metricas,
    }
