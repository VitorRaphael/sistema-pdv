"""origem e numero_pedido na comanda para pedidos do totem

Revision ID: e9a1c3f5b208
Revises: d4f2a8b1c609
Create Date: 2026-11-19 00:00:00.000000

Adiciona `origem` (`"TOTEM"` | NULL) e `numero_pedido` (sequencial por
`caixa_id`, começando em 1 a cada turno) na tabela `comandas`, com restrição
UNIQUE `(caixa_id, numero_pedido)` para garantir no banco que dois totens
simultâneos nunca recebam o mesmo número no mesmo turno.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e9a1c3f5b208"
down_revision: Union[str, Sequence[str], None] = "d4f2a8b1c609"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("comandas") as batch:
        batch.add_column(sa.Column("origem", sa.String(length=10), nullable=True))
        batch.add_column(sa.Column("numero_pedido", sa.Integer(), nullable=True))
        batch.create_unique_constraint(
            "uq_comandas_caixa_numero_pedido", ["caixa_id", "numero_pedido"]
        )


def downgrade() -> None:
    with op.batch_alter_table("comandas") as batch:
        batch.drop_constraint("uq_comandas_caixa_numero_pedido", type_="unique")
        batch.drop_column("numero_pedido")
        batch.drop_column("origem")
