"""Leituras da vitrine do totem (`domain/vitrine.py`).

Tudo aqui é consulta curta e de lote — a vitrine é montada a cada abertura do
totem no PDV fraco da loja, então nada de uma consulta por produto.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from gestor_comercial.domain.combo_item import ComboItem
from gestor_comercial.domain.comanda import Comanda
from gestor_comercial.domain.item_comanda import ItemComanda
from gestor_comercial.domain.vitrine import (
    AdicionalDaSubcategoria,
    VitrineSecao,
    VitrineSecaoSubcategoria,
    VitrineSugestao,
)


class VitrineRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def secoes(self) -> list[tuple[int, str, list[int]]]:
        """(id, nome, subcategorias em ordem) das seções ativas, em ordem."""
        linhas = self.session.execute(
            select(VitrineSecao.id, VitrineSecao.nome, VitrineSecaoSubcategoria.subcategoria_id)
            .outerjoin(VitrineSecaoSubcategoria, VitrineSecaoSubcategoria.secao_id == VitrineSecao.id)
            .where(VitrineSecao.ativo.is_(True))
            .order_by(VitrineSecao.ordem, VitrineSecao.id, VitrineSecaoSubcategoria.ordem, VitrineSecaoSubcategoria.id)
        ).all()
        resultado: list[tuple[int, str, list[int]]] = []
        for secao_id, nome, subcategoria_id in linhas:
            if not resultado or resultado[-1][0] != secao_id:
                resultado.append((secao_id, nome, []))
            if subcategoria_id is not None:
                resultado[-1][2].append(subcategoria_id)
        return resultado

    def adicionais_por_subcategoria(self) -> dict[int, list[int]]:
        """subcategoria → ids dos adicionais que ela aceita, em ordem."""
        linhas = self.session.execute(
            select(AdicionalDaSubcategoria.subcategoria_id, AdicionalDaSubcategoria.produto_id).order_by(
                AdicionalDaSubcategoria.subcategoria_id,
                AdicionalDaSubcategoria.ordem,
                AdicionalDaSubcategoria.id,
            )
        ).all()
        resultado: dict[int, list[int]] = defaultdict(list)
        for subcategoria_id, produto_id in linhas:
            resultado[subcategoria_id].append(produto_id)
        return dict(resultado)

    def adicionais_da_subcategoria(self, subcategoria_id: int) -> list[int]:
        return list(
            self.session.scalars(
                select(AdicionalDaSubcategoria.produto_id)
                .where(AdicionalDaSubcategoria.subcategoria_id == subcategoria_id)
                .order_by(AdicionalDaSubcategoria.ordem, AdicionalDaSubcategoria.id)
            )
        )

    def sugestoes(self) -> list[int]:
        return list(
            self.session.scalars(
                select(VitrineSugestao.produto_id).order_by(VitrineSugestao.ordem, VitrineSugestao.id)
            )
        )

    def componentes_dos_combos(self) -> dict[int, list[tuple[int, int]]]:
        """combo → [(produto, quantidade)], de todos os combos de uma vez."""
        linhas = self.session.execute(
            select(ComboItem.combo_id, ComboItem.produto_id, ComboItem.quantidade).order_by(
                ComboItem.combo_id, ComboItem.id
            )
        ).all()
        resultado: dict[int, list[tuple[int, int]]] = defaultdict(list)
        for combo_id, produto_id, quantidade in linhas:
            resultado[combo_id].append((produto_id, quantidade))
        return dict(resultado)

    def componentes_do_combo(self, combo_id: int) -> list[tuple[int, int]]:
        return [
            (produto_id, quantidade)
            for produto_id, quantidade in self.session.execute(
                select(ComboItem.produto_id, ComboItem.quantidade)
                .where(ComboItem.combo_id == combo_id)
                .order_by(ComboItem.id)
            )
        ]

    def mais_vendidos(self, desde: datetime, limite: int) -> list[int]:
        """Produtos com mais unidades vendidas desde `desde`, sem adicional.

        Conta item não cancelado de comanda não cancelada, pela data de
        abertura da comanda (`lancado_em` é NULL nos itens antigos). Adicional
        lançado como filho (`item_pai_id`) não conta: "Bacon" não é o que o
        cliente veio comprar.
        """
        unidades = func.sum(ItemComanda.quantidade)
        stmt = (
            select(ItemComanda.produto_id, unidades)
            .join(Comanda, Comanda.id == ItemComanda.comanda_id)
            .where(
                ItemComanda.cancelado.is_(False),
                ItemComanda.item_pai_id.is_(None),
                Comanda.aberta_em >= desde,
                Comanda.cancelada_em.is_(None),
            )
            .group_by(ItemComanda.produto_id)
            .order_by(unidades.desc(), ItemComanda.produto_id)
            .limit(limite)
        )
        return [produto_id for produto_id, _ in self.session.execute(stmt)]
