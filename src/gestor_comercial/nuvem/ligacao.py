"""A única linha que o `main.py` precisa saber sobre a nuvem.

Existe para que o boot não tenha que conhecer configuração, credencial, cliente
e worker — quatro peças cujo único arranjo válido é este. E porque a regra que
sustenta a pasta inteira (o caixa não depende da internet) tem que valer no
boot, onde é mais fácil quebrá-la: **nada aqui levanta e nada aqui bloqueia**.

Os três desligamentos possíveis — sem `nuvem.json`, sem `google-auth`, sem
credencial legível — terminam do mesmo jeito: `None`, uma linha no `gestor.log`
e o PDV abrindo igual.
"""

from __future__ import annotations

from gestor_comercial.core.resilience import logger_do_app
from gestor_comercial.nuvem import credenciais, firestore, worker


def ligar() -> worker.WorkerDaNuvem | None:
    """Sobe o espelho se a máquina estiver configurada para a nuvem."""
    try:
        configuracao = credenciais.carregar()
        cliente = firestore.abrir(configuracao)
    except Exception:  # noqa: BLE001 — cinto: as duas já prometem não levantar
        logger_do_app().exception(
            "Espelho da nuvem desligado por erro inesperado. O PDV segue normal."
        )
        return None
    # O leitor de pedidos só existe com a chave `quitacao_remota` ligada no
    # `nuvem.json`. Desligada (o padrão), o PDV não lê nada da nuvem.
    leitor = cliente if configuracao is not None and configuracao.quitacao_remota else None
    if leitor is not None:
        logger_do_app().info("Quitação de consumo pelo app do dono: LIGADA")
    restaurante = configuracao.restaurante_id if configuracao is not None else None
    if leitor is None:
        return worker.subir(cliente, restaurante)  # o caminho de sempre, intocado
    return worker.subir(cliente, restaurante, leitor_de_pedidos=leitor)
