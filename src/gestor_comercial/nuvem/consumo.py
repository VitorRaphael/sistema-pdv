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
