"""`dinheiro()`: a única porta de entrada de valor monetário (A3-05)."""

from __future__ import annotations

from decimal import Decimal

import pytest

from gestor_comercial.services.dinheiro import dinheiro


@pytest.mark.parametrize("booleano", [True, False])
def test_dinheiro_recusa_bool(booleano):
    """`bool` é subclasse de `int`: sem recusa, `dinheiro(True)` virava R$ 1,00."""
    with pytest.raises(TypeError):
        dinheiro(booleano)
