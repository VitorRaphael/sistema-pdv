"""Prova de fumaça da V2 Fase 3: o espelho da nuvem, de ponta a ponta.

Roda: `.venv\\Scripts\\python.exe tools\\fumaca_v3.py`

É o complemento da suíte, no mesmo espírito de `fumaca_v2.py`: lá o espelho
roda sobre banco em memória e um `UnitOfWork` que o teste construiu; aqui ele
roda sobre um banco SQLite de arquivo, com migrations e seed, e dentro da
thread de verdade — que é onde as duas coisas que podem dar errado dão errado:
a `Session` nascer na thread errada e a fila não enxergar o que o caixa gravou.

**Nada toca o banco de trabalho.** `GESTOR_COMERCIAL_DB` aponta para um arquivo
temporário criado do zero, e o caminho da pasta descartável é impresso no fim.

O que ele prova, na ordem: a tabela nasce pela migration, a comanda aberta NÃO
é enfileirada, a venda fechada é, o documento sobe com o dinheiro em texto, o
reenvio sobrescreve em vez de duplicar, internet caída deixa a venda pendente e
recua, o turno encerrado vai para a coleção dele, e a thread de verdade sobe,
espelha e encerra sem segurar o processo.
"""

from __future__ import annotations

import os
import sys
import tempfile
import time
from pathlib import Path

PASTA = Path(tempfile.mkdtemp(prefix="fumaca_fase3_"))
os.environ["GESTOR_COMERCIAL_DB"] = str(PASTA / "gestor_comercial.db")

from datetime import datetime
from decimal import Decimal

from alembic import command
from alembic.config import Config

from gestor_comercial.core.caminhos import recurso

config = Config(str(recurso("alembic.ini")))
config.attributes["boot_do_app"] = True
command.upgrade(config, "head")

from gestor_comercial.repository.seed import run_seed

run_seed()

from gestor_comercial.domain.caixa import Caixa
from gestor_comercial.domain.enums import FormaPagamento, StatusCaixa
from gestor_comercial.domain.fila_nuvem import TipoDeEnvio
from gestor_comercial.nuvem.cliente import ClienteDeMemoria, ClienteQueRecusa
from gestor_comercial.nuvem.worker import EspelhoDaNuvem, WorkerDaNuvem
from gestor_comercial.repository.unit_of_work import UnitOfWork
from gestor_comercial.services.auth_service import AuthService
from gestor_comercial.services.comanda_service import ComandaService
from gestor_comercial.services.funcionario_service import FuncionarioService
from gestor_comercial.services.loja_config_service import SENHA_LOGIN_PADRAO
from gestor_comercial.services.pagamento_service import PagamentoService

RESTAURANTE = "food-truck-do-pai"
VENDAS = f"restaurantes/{RESTAURANTE}/vendas"
TURNOS = f"restaurantes/{RESTAURANTE}/turnos"

falhas: list[str] = []


def conferir(nome: str, condicao: bool, detalhe: str = "") -> None:
    print(f"{'OK  ' if condicao else 'FALHA'} {nome}{(' — ' + detalhe) if detalhe else ''}")
    if not condicao:
        falhas.append(nome)


def fechar_uma_venda(comandas, pagamentos, mesa_id: int, produto_id: int, quantidade: int = 2):
    comanda = comandas.abrir_por_mesa(mesa_id)
    comandas.lancar_item(comanda.id, produto_id, quantidade=quantidade)
    total = comandas.calcular_total_a_pagar(comanda.id)
    comandas.fechar_para_conferencia(comanda.id)
    pagamentos.registrar(comanda.id, FormaPagamento.DINHEIRO, total)
    return comanda


with UnitOfWork() as uow:
    auth = AuthService(uow)
    gerente = uow.usuarios.listar_todos()[0]
    auth.login_como(gerente.id, SENHA_LOGIN_PADRAO)

    caixa = uow.caixas.salvar(
        Caixa(valor_abertura=Decimal("100.00"), aberto_em=datetime.now(), aberto_por_id=gerente.id)
    )
    uow.commit()

    comandas = ComandaService(uow, auth)
    pagamentos = PagamentoService(uow, auth, comandas, FuncionarioService(uow, auth))
    mesa = uow.mesas.listar_todos()[0]
    produto = next(p for p in uow.produtos.listar_todos() if not p.is_combo)
    print(f"banco em {os.environ['GESTOR_COMERCIAL_DB']}")
    print(f"cardápio com {len(uow.produtos.listar_todos())} produtos, {len(uow.mesas.listar_todos())} mesas\n")

    nuvem = ClienteDeMemoria()
    espelho = EspelhoDaNuvem(uow, nuvem, RESTAURANTE)

    # 1. Estado vivo não sobe.
    aberta = comandas.abrir_por_mesa(uow.mesas.listar_todos()[1].id)
    comandas.lancar_item(aberta.id, produto.id, quantidade=1)
    resultado = espelho.ciclo()
    conferir("comanda aberta não é enfileirada", resultado.enfileirados == 0, str(resultado))

    # 2. Venda fechada sobe inteira.
    venda = fechar_uma_venda(comandas, pagamentos, mesa.id, produto.id)
    resultado = espelho.ciclo()
    conferir("a venda fechada sobe num ciclo", resultado.enviados == 1, str(resultado))

    documentos = nuvem.da_colecao(VENDAS)
    doc = documentos[0] if documentos else {}
    conferir("foi para a coleção de vendas", len(documentos) == 1)
    conferir("dinheiro sobe como texto", isinstance(doc.get("valor_total"), str), str(doc.get("valor_total")))
    conferir("o nome do produto vai escrito, não o id", bool(doc.get("itens", [{}])[0].get("produto")))
    conferir(
        "o total bate com o do caixa",
        doc.get("valor_total") == f"{produto.preco * 2:.2f}",
        f"{doc.get('valor_total')} vs {produto.preco * 2:.2f}",
    )

    # 3. Nada sobe duas vezes.
    resultado = espelho.ciclo()
    conferir("o ciclo seguinte não reenvia", resultado.enviados == 0, str(resultado))

    # 4. Reenvio sobrescreve (resposta perdida no Wi-Fi).
    linha = uow.fila_nuvem.buscar(TipoDeEnvio.VENDA, venda.id)
    linha.enviado_em = None
    uow.commit()
    espelho.ciclo()
    conferir("reenviar sobrescreve em vez de duplicar", len(nuvem.da_colecao(VENDAS)) == 1)

    # 5. Internet caída: a venda fica, e recua.
    sem_rede = EspelhoDaNuvem(uow, ClienteQueRecusa(), RESTAURANTE)
    outra = fechar_uma_venda(comandas, pagamentos, mesa.id, produto.id, quantidade=1)
    resultado = sem_rede.ciclo()
    linha = uow.fila_nuvem.buscar(TipoDeEnvio.VENDA, outra.id)
    conferir("internet caída não perde a venda", resultado.falhas == 1 and linha.pendente)
    conferir("e marca a próxima tentativa (recuo)", linha.proxima_tentativa_em is not None)

    # 6. Turno encerrado vai para a coleção dele.
    caixa.status = StatusCaixa.FECHADO
    caixa.fechado_em = datetime.now()
    caixa.valor_contado_dinheiro = Decimal("340.00")
    uow.commit()
    espelho.ciclo()
    conferir("o turno encerrado sobe em turnos", len(nuvem.da_colecao(TURNOS)) == 1)

# 7. A thread de verdade: abre o próprio banco, espelha e encerra.
#
# A venda nova é fechada aqui de propósito: a única linha que sobrou pendente
# do passo 5 é a que RECUOU, e a thread não pode tocá-la antes da hora — o que
# vira a última conferência deste roteiro.
with UnitOfWork() as uow:
    auth = AuthService(uow)
    auth.login_como(uow.usuarios.listar_todos()[0].id, SENHA_LOGIN_PADRAO)
    comandas = ComandaService(uow, auth)
    pagamentos = PagamentoService(uow, auth, comandas, FuncionarioService(uow, auth))
    uow.caixas.salvar(
        Caixa(valor_abertura=Decimal("100.00"), aberto_em=datetime.now())
    )
    uow.commit()
    ultima = fechar_uma_venda(
        comandas, pagamentos, uow.mesas.listar_todos()[2].id,
        next(p for p in uow.produtos.listar_todos() if not p.is_combo).id, quantidade=1
    )
    recuada = uow.fila_nuvem.contar_pendentes()

na_thread = ClienteDeMemoria()
worker = WorkerDaNuvem(na_thread, RESTAURANTE, intervalo=0.2)
worker.iniciar()
for _ in range(50):
    if na_thread.envios:
        break
    time.sleep(0.1)
conferir(
    "a thread abriu a própria Session e espelhou",
    na_thread.envios == [(VENDAS, f"venda-{ultima.id}")],
    str(na_thread.envios),
)
worker.encerrar()
conferir("e encerrou sem segurar o processo", not worker.vivo)

with UnitOfWork() as uow:
    linha = uow.fila_nuvem.buscar(TipoDeEnvio.VENDA, ultima.id)
    conferir("a venda nova ficou marcada como enviada", linha.enviado_em is not None)
    conferir(
        "e a linha que recuou não foi tentada antes da hora",
        uow.fila_nuvem.contar_pendentes() == 1,
        f"{recuada} pendente(s) antes da thread",
    )

# 8. O cliente de VERDADE (REST + urllib), contra um Firestore de mentira.
#
# A suíte já exercita o `ClienteFirestore` com transporte dublê e com socket;
# o que só esta bancada prova é o encontro das duas metades: o documento que o
# coletor montou a partir de uma venda de verdade, do banco de arquivo, saindo
# pela fiação real do `urllib` no formato tipado que o Google aceita. Um erro
# de conversão aqui é o tipo de coisa que passaria em tudo e só apareceria no
# dia em que o dono abrisse o dashboard.
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

from gestor_comercial.nuvem.firestore import ClienteFirestore, TransporteDoGoogle

recebidos: list[tuple[str, dict]] = []


class _FirestoreDeMentira(BaseHTTPRequestHandler):
    def do_PATCH(self):  # noqa: N802 — nome exigido pelo BaseHTTPRequestHandler
        tamanho = int(self.headers.get("Content-Length") or 0)
        recebidos.append((self.path, json.loads(self.rfile.read(tamanho) or b"{}")))
        corpo = b"{}"
        self.send_response(200)
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def log_message(self, *_):
        pass


class _CredencialDeMentira:
    """A superfície que o transporte usa do `google-auth`, sem chave nenhuma."""

    valid = True

    def apply(self, cabecalhos):
        cabecalhos["Authorization"] = "Bearer fumaca"

    def refresh(self, _pedido):
        pass


servidor_falso = HTTPServer(("127.0.0.1", 0), _FirestoreDeMentira)
threading.Thread(target=servidor_falso.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{servidor_falso.server_address[1]}"

with UnitOfWork() as uow:
    linha = uow.fila_nuvem.buscar(TipoDeEnvio.VENDA, ultima.id)
    documento = json.loads(linha.documento)

ClienteFirestore("turing-fumaca", TransporteDoGoogle(_CredencialDeMentira()), base=base).enviar(
    VENDAS, f"venda-{ultima.id}", documento
)
servidor_falso.shutdown()
servidor_falso.server_close()

caminho, corpo = recebidos[0] if recebidos else ("", {})
conferir(
    "o cliente REST bateu na URL do id derivado",
    caminho == (
        f"/v1/projects/turing-fumaca/databases/(default)/documents/{VENDAS}/venda-{ultima.id}"
    ),
    caminho,
)
campos = corpo.get("fields", {})
conferir(
    "e o documento subiu no formato tipado do Firestore",
    campos.get("valor_total") == {"stringValue": documento["valor_total"]},
    str(campos.get("valor_total")),
)
conferir(
    "com o id inteiro como texto e nenhum campo virando float",
    campos.get("id") == {"integerValue": str(documento["id"])}
    and not any("doubleValue" in valor for valor in campos.values()),
    str(campos.get("id")),
)

print()
print("PASTA DESCARTÁVEL:", PASTA)
print("RESULTADO:", "TUDO VERDE" if not falhas else f"{len(falhas)} FALHAS: {falhas}")
sys.exit(1 if falhas else 0)
