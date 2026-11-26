"""A vitrine do totem: como o cardápio é ARRUMADO para o cliente (2026-11-26).

O cardápio do PDV (categoria → subcategoria → produto) é organizado para quem
opera: a categoria decide a impressora, e "Lanches" guarda de podrão a megas e
adicionais. O cliente no totem precisa de outra arrumação — poucas seções, na
ordem em que se monta uma refeição — sem que isso mexa em impressora, relatório
ou balcão. Por isso a vitrine é uma camada **por cima** do cardápio, e não uma
reorganização dele: ela só aponta para subcategorias e produtos que já existem.
Nenhum produto nasce aqui.

As quatro tabelas:

* `vitrine_secoes`: as seções do totem, em ordem ("Combos", "Lanches"...);
* `vitrine_secao_subcategorias`: que subcategorias formam cada seção, em ordem
  (uma subcategoria fica em no máximo uma seção);
* `adicionais_da_subcategoria`: que adicionais os produtos de uma subcategoria
  aceitam ("Smashs" aceita Carne Smash, Ovo Extra...). A regra é por
  subcategoria, e não por produto, porque é assim que a cozinha pensa ("todo
  smash aceita carne extra") e porque são 6 grupos a configurar, não 60 lanches;
* `vitrine_sugestoes`: os produtos da tela única de sugestão no fim do pedido.

Todas com `ON DELETE CASCADE`: excluir a subcategoria ou o produto no Cardápio
leva junto só a configuração da vitrine, e nunca é recusado por causa dela.
"""

from sqlalchemy import Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from gestor_comercial.repository.base import Base


class VitrineSecao(Base):
    __tablename__ = "vitrine_secoes"

    id: Mapped[int] = mapped_column(primary_key=True)
    nome: Mapped[str] = mapped_column(String(40), nullable=False)
    ordem: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    ativo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class VitrineSecaoSubcategoria(Base):
    __tablename__ = "vitrine_secao_subcategorias"

    id: Mapped[int] = mapped_column(primary_key=True)
    secao_id: Mapped[int] = mapped_column(
        ForeignKey("vitrine_secoes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subcategoria_id: Mapped[int] = mapped_column(
        ForeignKey("subcategorias.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    ordem: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class AdicionalDaSubcategoria(Base):
    __tablename__ = "adicionais_da_subcategoria"

    id: Mapped[int] = mapped_column(primary_key=True)
    subcategoria_id: Mapped[int] = mapped_column(
        ForeignKey("subcategorias.id", ondelete="CASCADE"), nullable=False, index=True
    )
    produto_id: Mapped[int] = mapped_column(
        ForeignKey("produtos.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ordem: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    __table_args__ = (
        UniqueConstraint("subcategoria_id", "produto_id", name="uq_adicional_por_subcategoria"),
    )


class VitrineSugestao(Base):
    __tablename__ = "vitrine_sugestoes"

    id: Mapped[int] = mapped_column(primary_key=True)
    produto_id: Mapped[int] = mapped_column(
        ForeignKey("produtos.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    ordem: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
