"""Prova de fumaça da V2: o servidor da rede local, de ponta a ponta.

Roda: `.venv\Scripts\python.exe tools\fumaca_v2.py`

Sobe o servidor de VERDADE (uvicorn, socket de verdade), fala com ele por HTTP
como o celular do garçom falaria, e confere que o caminho de volta entrega o
aviso na thread da janela. É o complemento da suíte: lá o app do FastAPI roda
sobre banco em memória, e aqui roda o programa inteiro sobre um banco SQLite de
arquivo, com migrations, seed e o cardápio de 113 produtos.

**Nada toca o banco de trabalho.** `GESTOR_COMERCIAL_DB` aponta para um arquivo
temporário criado do zero, e o caminho da pasta descartável é impresso no fim.

O que ele prova, na ordem: saúde sem token, 401 sem token, mesas, cardápio,
dinheiro como texto (regra 1 do contrato), pedido aceito com 201, falha de
impressão VOLTANDO DENTRO do 201 (regra 2), o aviso que só é entregue quando o
laço do Qt roda, a `Session` do PDV enxergando o que o servidor gravou noutra
thread, e o 409 de mesa e comanda juntas.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

PASTA = Path(tempfile.mkdtemp(prefix="fumaca_fase2_"))
os.environ["GESTOR_COMERCIAL_DB"] = str(PASTA / "gestor_comercial.db")
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

import urllib.error
import urllib.request
import json
from decimal import Decimal
from datetime import datetime

from PySide6.QtWidgets import QApplication

app = QApplication([])

from alembic import command
from alembic.config import Config

from gestor_comercial.core.caminhos import recurso

config = Config(str(recurso("alembic.ini")))
config.attributes["boot_do_app"] = True
command.upgrade(config, "head")

from gestor_comercial.repository.seed import run_seed

run_seed()

from gestor_comercial.api.servidor import subir
from gestor_comercial.repository.unit_of_work import UnitOfWork
from gestor_comercial.services.auth_service import AuthService
from gestor_comercial.services.caixa_service import CaixaService
from gestor_comercial.services.loja_config_service import SENHA_LOGIN_PADRAO
from gestor_comercial.services.pareamento_service import PareamentoService
from gestor_comercial.ui.ponte_do_servidor import PonteDoServidor

falhas: list[str] = []


def conferir(nome: str, condicao: bool, detalhe: str = "") -> None:
    print(f"{'OK  ' if condicao else 'FALHA'} {nome}{(' — ' + detalhe) if detalhe else ''}")
    if not condicao:
        falhas.append(nome)


def pedir(caminho: str, token: str | None = None, corpo: dict | None = None):
    requisicao = urllib.request.Request(
        f"{url}{caminho}",
        data=json.dumps(corpo).encode() if corpo else None,
        headers={
            **({"X-Token-Atendente": token} if token else {}),
            **({"Content-Type": "application/json"} if corpo else {}),
        },
        method="POST" if corpo else "GET",
    )
    try:
        with urllib.request.urlopen(requisicao, timeout=20) as resposta:
            return resposta.status, json.loads(resposta.read())
    except urllib.error.HTTPError as erro:
        return erro.code, json.loads(erro.read())


with UnitOfWork() as uow:
    auth = AuthService(uow)

    # Um turno aberto POR alguém: é dele a identidade que a venda do celular usa.
    gerente = uow.usuarios.listar_todos()[0]
    CaixaService(uow, auth)  # só para garantir que o módulo carrega
    from gestor_comercial.domain.caixa import Caixa

    uow.caixas.salvar(
        Caixa(
            valor_abertura=Decimal("100.00"),
            aberto_em=datetime.now(),
            aberto_por_id=gerente.id,
        )
    )
    uow.commit()

    token = PareamentoService(uow).gerar()

    # A ponte, criada na thread do Qt como o boot faz.
    ponte = PonteDoServidor()
    recebidos: list[int] = []
    ponte.pedido_recebido.connect(recebidos.append)

    servidor = subir(avisar_pedido=ponte.notificar)
    if servidor is None:
        print("FALHA: o servidor não subiu")
        sys.exit(1)
    url = f"http://127.0.0.1:{servidor.porta}"
    print(f"servidor de pé em {url} (anunciado como {servidor.url})\n")

    status, corpo = pedir("/api/v1/saude")
    conferir("saúde responde sem token", status == 200 and corpo["pareado"] is True, str(corpo))

    status, _ = pedir("/api/v1/mesas")
    conferir("sem token dá 401", status == 401)

    status, salao = pedir("/api/v1/mesas", token)
    conferir("mesas com token", status == 200 and len(salao["mesas"]) > 0, f"{len(salao['mesas'])} mesas")

    status, menu = pedir("/api/v1/cardapio", token)
    conferir(
        "cardápio com token",
        status == 200 and len(menu["produtos"]) > 0,
        f"{len(menu['categorias'])} categorias, {len(menu['produtos'])} produtos",
    )
    conferir(
        "dinheiro vem como texto (regra 1 do contrato)",
        all(isinstance(p["preco"], str) for p in menu["produtos"]),
    )

    mesa = salao["mesas"][0]
    produto = menu["produtos"][0]
    conferir("aviso ainda não chegou", recebidos == [])

    status, aceito = pedir(
        "/api/v1/pedidos",
        token,
        {
            "mesa_id": mesa["id"],
            "pin": SENHA_LOGIN_PADRAO,
            "itens": [{"produto_id": produto["id"], "quantidade": 2, "observacao": "sem cebola"}],
        },
    )
    conferir("pedido aceito com 201", status == 201, str(aceito))

    if status == 201:
        conferir("total veio como texto", isinstance(aceito["total"], str), aceito["total"])
        conferir(
            "falha de impressão não derrubou o 201",
            "impressao" in aceito,
            str(aceito.get("impressao")),
        )

        # O caminho de volta: o aviso só é entregue quando o laço do Qt roda.
        conferir("nada entregue antes do laço de eventos", recebidos == [])
        app.processEvents()
        conferir(
            "a ponte entregou o aviso na thread do Qt",
            recebidos == [aceito["comanda_id"]],
            str(recebidos),
        )

        # E o que a tela leria agora é o estado final do pedido.
        uow.renovar_leitura()
        itens = uow.itens.listar_por_comanda(aceito["comanda_id"])
        conferir("a Session do PDV enxerga o item gravado pelo servidor", len(itens) == 1)

    status, _ = pedir(
        "/api/v1/pedidos",
        token,
        {"mesa_id": mesa["id"], "comanda_id": 1, "pin": SENHA_LOGIN_PADRAO, "itens": [{"produto_id": produto["id"], "quantidade": 1}]},
    )
    conferir("mesa E comanda juntas dá 409", status == 409)

    servidor.encerrar()

print()
print("PASTA DESCARTÁVEL:", PASTA)
print("RESULTADO:", "TUDO VERDE" if not falhas else f"{len(falhas)} FALHAS: {falhas}")
sys.exit(1 if falhas else 0)
