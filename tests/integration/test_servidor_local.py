"""O servidor de pé numa thread, com porta de verdade — V2 Fase 1.

Diferente de `test_api_local.py`, que exercita as rotas pelo `TestClient` (sem
socket nenhum), aqui o uvicorn sobe mesmo, escuta numa porta do sistema e é
alcançado por HTTP real. É o que prova as três promessas de `api/servidor.py`:
ele sobe, ele desce, e ele **não derruba o PDV** quando não consegue subir.
"""

import socket

import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from gestor_comercial.api import servidor as servidor_local
from gestor_comercial.api.contexto import montar
from gestor_comercial.repository.base import Base
from gestor_comercial.repository.unit_of_work import UnitOfWork

TEMPO_LIMITE = 5.0


@pytest.fixture
def abrir_contexto():
    """Contexto de teste sobre um banco em memória compartilhado entre threads.

    Mesmo motivo de `test_api_local.py`: o servidor atende noutra thread, e o
    pool padrão do SQLite em memória daria a ela um banco vazio.
    """
    from contextlib import contextmanager

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    sessao = sessionmaker(bind=engine)()
    uow = UnitOfWork(session=sessao)

    @contextmanager
    def abrir():
        yield montar(uow)

    yield abrir
    sessao.close()


@pytest.fixture
def servidor(abrir_contexto):
    local = servidor_local.subir(abrir_contexto)
    assert local is not None, "o servidor não subiu — veja o gestor.log do teste"
    yield local
    local.encerrar()


def test_servidor_responde_por_http_de_verdade(servidor):
    resposta = httpx.get(f"{servidor.url}/api/v1/saude", timeout=TEMPO_LIMITE)

    assert resposta.status_code == 200
    assert resposta.json()["versao_contrato"] == 1


def test_a_porta_escolhida_esta_na_faixa_do_contrato(servidor):
    assert servidor_local.PORTA_INICIAL <= servidor.porta <= servidor_local.PORTA_FINAL


def test_encerrar_derruba_a_thread(abrir_contexto):
    local = servidor_local.subir(abrir_contexto)

    local.encerrar()

    assert not local.vivo


def test_porta_ocupada_faz_ele_pular_para_a_proxima(abrir_contexto):
    """Porta ocupada não pode significar "hoje o celular não funciona"."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as ocupada:
        ocupada.bind((servidor_local.ENDERECO_DE_ESCUTA, 0))
        ocupada.listen(1)
        porta_ocupada = ocupada.getsockname()[1]

        escolhida = servidor_local.primeira_porta_livre(
            inicio=porta_ocupada, fim=porta_ocupada + 10
        )

        assert escolhida is not None
        assert escolhida > porta_ocupada


def test_faixa_toda_ocupada_devolve_none_e_nao_levanta(abrir_contexto, monkeypatch):
    """A promessa 1: o PDV abre mesmo quando o servidor não tem onde subir.

    `subir()` devolvendo `None` é a resposta inteira — a tela de pareamento lê
    isso como "o servidor não está no ar" e o pai do Vitor segue vendendo.
    """
    monkeypatch.setattr(servidor_local, "primeira_porta_livre", lambda *_, **__: None)

    assert servidor_local.subir(abrir_contexto) is None


def test_ip_da_maquina_nunca_levanta():
    """Sem rede, o QR fica inútil — mas a tela abre e mostra o endereço."""
    ip = servidor_local.ip_da_maquina()

    assert ip.count(".") == 3


def test_a_thread_e_daemon(servidor):
    """A promessa 2: fechar a janela não pode deixar o `.exe` no Gerenciador
    de Tarefas esperando uma requisição pendurada."""
    assert servidor._thread.daemon is True
