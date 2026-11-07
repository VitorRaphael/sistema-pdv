"""O consumo em aberto dos funcionários, para o app do dono quitar pelo celular.

Decisão do Vitor (2026-10-31): o PDV só LANÇA o consumo e o dono quita pelo
telefone, o total por padrão ou um valor parcial. Este módulo é o primeiro passo
e é só **espelho**: publica quanto cada funcionário deve e quais retiradas ainda
têm saldo. Quem altera saldo continua sendo o PDV — o app nunca grava um saldo,
só (mais adiante) pede uma quitação, e o PDV a aplica.

Puro: as retiradas pendentes entram, um dicionário sai. O pendente de cada uma
já vem calculado por `PagamentoService.pendente_do_consumo`, a fórmula única
(valor menos o quitado); aqui só se soma e se agrupa.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from gestor_comercial.nuvem.documentos import instante
from gestor_comercial.services.dinheiro import dinheiro

ZERO = Decimal("0")

# Quantas retiradas de cada pessoa vão no documento. A lista só serve para o dono
# ver "do que é essa dívida"; o saldo, esse sempre cobre todas.
MAXIMO_DE_RETIRADAS = 20

TIPO = "CONSUMO_EM_ABERTO"


def montar_consumo_em_aberto(retiradas: list[dict], gerado_em: datetime) -> dict:
    """`retiradas`: id, funcionario_id, nome, ativo, em (datetime), valor, quitado,
    pendente (todos `Decimal`), na ordem da fila de dívida (mais antiga primeiro)."""
    por_pessoa: dict[int, dict] = {}
    for r in retiradas:
        if r["pendente"] <= ZERO:
            continue
        pessoa = por_pessoa.setdefault(
            r["funcionario_id"],
            {"nome": r["nome"], "ativo": r["ativo"], "saldo": ZERO, "retiradas": []},
        )
        pessoa["saldo"] += r["pendente"]
        pessoa["retiradas"].append(r)

    funcionarios = []
    for funcionario_id, p in sorted(por_pessoa.items(), key=lambda kv: (kv[1]["nome"], kv[0])):
        visiveis = p["retiradas"][:MAXIMO_DE_RETIRADAS]
        funcionarios.append(
            {
                "funcionario_id": funcionario_id,
                "nome": p["nome"],
                "ativo": p["ativo"],
                "saldo": f"{dinheiro(p['saldo']):.2f}",
                "retiradas": [
                    {
                        "id": r["id"],
                        "em": instante(r["em"]),
                        "valor": f"{dinheiro(r['valor']):.2f}",
                        "quitado": f"{dinheiro(r['quitado']):.2f}",
                        "pendente": f"{dinheiro(r['pendente']):.2f}",
                    }
                    for r in visiveis
                ],
                "retiradas_omitidas": len(p["retiradas"]) - len(visiveis),
            }
        )
    total = sum((p["saldo"] for p in por_pessoa.values()), ZERO)
    return {
        "tipo": TIPO,
        "gerado_em": gerado_em.isoformat(timespec="seconds"),
        "total_em_aberto": f"{dinheiro(total):.2f}",
        "funcionarios": funcionarios,
    }


# ---------------------------------------------------------------------------
# O histórico mês a mês (aba Funcionários → Consumo do app do dono)
# ---------------------------------------------------------------------------

TIPO_DO_MES = "CONSUMO_DO_MES"
MESES_DE_HISTORICO = 13

ABERTO = "ABERTO"
PARCIAL = "PARCIAL"
PAGO = "PAGO"


def id_do_consumo_do_mes(ano: int, mes: int) -> str:
    return f"mes-{ano}-{mes:02d}"


def situacao_da_retirada(valor: Decimal, pendente: Decimal) -> str:
    """ABERTO (nada pago), PARCIAL (pago em parte) ou PAGO. A conta é do PDV."""
    if pendente <= ZERO:
        return PAGO
    return ABERTO if pendente >= valor else PARCIAL


def montar_consumo_do_mes(retiradas: list[dict], ano: int, mes: int, gerado_em: datetime) -> dict:
    """Todas as retiradas do mês — abertas e pagas — com a assinatura de cada uma.

    `retiradas`: id, funcionario_id, nome, em (datetime), valor, quitado, pendente
    (`Decimal`) e `assinatura` (o JSON do traço, ou `None` nos consumos lançados
    antes da assinatura existir). O app só lê: ele desenha o traço e escolhe a cor
    de Aberto/Pago pela palavra que vem daqui.

    `itens` (opcional, lista vazia se faltar): o que o funcionário levou nessa
    retirada — `produto`, `quantidade`, `valor_unitario`, `valor` (`Decimal`) e
    `em` (quando o item foi lançado; é a data da retirada nos itens antigos que
    não guardaram a sua). É a mesma discriminação do modal de detalhes do PDV.
    """
    doMes = [r for r in retiradas if r["em"].year == ano and r["em"].month == mes]
    doMes.sort(key=lambda r: (r["em"], r["id"]), reverse=True)
    total = sum((r["valor"] for r in doMes), ZERO)
    pendente = sum((r["pendente"] for r in doMes), ZERO)
    return {
        "tipo": TIPO_DO_MES,
        "mes": f"{ano}-{mes:02d}",
        "gerado_em": gerado_em.isoformat(timespec="seconds"),
        "total": f"{dinheiro(total):.2f}",
        "em_aberto": f"{dinheiro(pendente):.2f}",
        "retiradas": [
            {
                "id": r["id"],
                "funcionario_id": r["funcionario_id"],
                "nome": r["nome"],
                "em": instante(r["em"]),
                "valor": f"{dinheiro(r['valor']):.2f}",
                "quitado": f"{dinheiro(r['quitado']):.2f}",
                "pendente": f"{dinheiro(r['pendente']):.2f}",
                "situacao": situacao_da_retirada(r["valor"], r["pendente"]),
                "assinatura": r.get("assinatura"),
                "itens": [
                    {
                        "produto": i["produto"],
                        "quantidade": i["quantidade"],
                        "valor_unitario": f"{dinheiro(i['valor_unitario']):.2f}",
                        "valor": f"{dinheiro(i['valor']):.2f}",
                        "em": instante(i["em"]),
                    }
                    for i in r.get("itens", [])
                ],
            }
            for r in doMes
        ],
    }
