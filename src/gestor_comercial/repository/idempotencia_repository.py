from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from gestor_comercial.domain.chave_idempotencia import ChaveIdempotencia
from gestor_comercial.repository.base import Repository


class IdempotenciaRepository(Repository[ChaveIdempotencia]):
    model = ChaveIdempotencia

    def __init__(self, session: Session) -> None:
        super().__init__(session)

    def buscar_por_chave(self, chave: str) -> ChaveIdempotencia | None:
        return self.session.scalars(
            select(ChaveIdempotencia).where(ChaveIdempotencia.chave == chave)
        ).first()
