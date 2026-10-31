"""Os pedidos do app do dono: o PDV lê, aplica e responde. (V2 Fase 4, etapa 2.)

Decisão do Vitor (2026-10-31): o PDV só LANÇA o consumo dos funcionários e o dono
QUITA pelo celular, o total ou um valor parcial. Isso faz o app escrever e o PDV
ler a nuvem pela primeira vez. O que mantém isso seguro é o desenho:

* **O app nunca altera saldo.** Ele cria um *pedido* (`restaurantes/{id}/pedidos/
  {id}`, só `create` nas regras do Firestore). Quem aplica é o PDV, com a regra de
  sempre (`PagamentoService`, do consumo mais antigo para o mais novo). O PDV
  continua sendo a única verdade do saldo, e o caixa não depende de internet.
* **Fora do caminho da venda.** Roda na thread do espelho, com a `Session`
  própria dele. Uma falha aqui vira log e nunca sobe para o PDV.
* **Cada pedido vale uma vez.** O registro (`PedidoRemoto`, com o id do documento
  como chave) é gravado na MESMA transação da baixa. Responder na nuvem vem
  depois, e é idempotente: se a resposta falhar, o ciclo seguinte reenvia o
  resultado guardado, sem reavaliar um pedido que já mudou o saldo.
* **O saldo é o da hora de aplicar.** "Quitar tudo" quita o que o PDV deve naquele
  instante, dentro da transação; o número que o dono viu na tela pode já ter mudado.
* **Recusar é um resultado.** Valor maior que o saldo, funcionário que não existe,
  pedido torto: tudo vira `RECUSADO` com o motivo escrito, e o dono vê no app.
  Erro inesperado (banco travado, por exemplo) NÃO recusa: deixa o pedido para o
  ciclo seguinte, e só depois de `TENTATIVAS_ATE_RECUSAR` falhas seguidas o recusa
  — um pedido que quebra sempre não pode virar uma linha de erro a cada 30 s.

Quem autoriza no PDV é o usuário "Dono (app)", criado inativo (ninguém consegue
escolhê-lo no login) com perfil de gerente: o extrato mostra que a baixa veio do
app, e o campo obrigatório `autorizado_por` continua preenchido.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, InvalidOperation

from gestor_comercial.core.resilience import logger_do_app
from gestor_comercial.domain.enums import PerfilUsuario
from gestor_comercial.domain.pedido_remoto import APLICADO, RECUSADO, PedidoRemoto
from gestor_comercial.domain.usuario import Usuario
from gestor_comercial.nuvem.cliente import ErroDaNuvem, LeitorDePedidos, PedidoDaNuvem
from gestor_comercial.repository.unit_of_work import UnitOfWork
from gestor_comercial.services.auth_service import AuthService
from gestor_comercial.services.comanda_service import ComandaService
from gestor_comercial.services.dinheiro import dinheiro
from gestor_comercial.services.exceptions import GestorComercialError
from gestor_comercial.services.funcionario_service import FuncionarioService
from gestor_comercial.services.pagamento_service import PagamentoService

COLECAO = "pedidos"
TIPO_QUITACAO = "QUITACAO_CONSUMO"
MODO_TOTAL = "TOTAL"
MODO_PARCIAL = "PARCIAL"
USUARIO_DO_APP = "Dono (app)"
LOTE = 20
TENTATIVAS_ATE_RECUSAR = 5


@dataclass(frozen=True)
class ResultadoDoCicloDePedidos:
    lidos: int = 0
    aplicados: int = 0
    recusados: int = 0
    respondidos: int = 0


class _Recusa(Exception):
    """Pedido que não pode ser aplicado: vira RECUSADO com este motivo."""


class ProcessadorDePedidos:
    def __init__(self, uow: UnitOfWork, leitor: LeitorDePedidos, restaurante_id: str) -> None:
        self._uow = uow
        self._leitor = leitor
        self._colecao = f"restaurantes/{restaurante_id}/{COLECAO}"
        auth = AuthService(uow)
        funcionarios = FuncionarioService(uow, auth)
        self._pagamentos = PagamentoService(uow, auth, ComandaService(uow, auth), funcionarios)
        self._falhas: dict[str, int] = {}

    def ciclo(self, agora: datetime | None = None) -> ResultadoDoCicloDePedidos:
        """Um ciclo. **Nunca levanta**: a nuvem fora do ar é o estado normal de uma loja."""
        agora = agora or datetime.now()
        try:
            pendentes = self._leitor.listar_pendentes(self._colecao, LOTE)
        except ErroDaNuvem as erro:
            logger_do_app().info("Pedidos do app não foram lidos: %s", erro)
            # Ainda dá para reenviar respostas de quem já foi tratado.
            return ResultadoDoCicloDePedidos(respondidos=self._responder_pendentes(agora))

        aplicados = recusados = 0
        for pedido in pendentes:
            try:
                resultado = self._tratar(pedido, agora)
            except Exception:  # noqa: BLE001 — o fim da linha: nada escapa para o PDV
                self._uow.rollback()
                resultado = self._falha_inesperada(pedido, agora)
            aplicados += resultado == APLICADO
            recusados += resultado == RECUSADO
        return ResultadoDoCicloDePedidos(
            lidos=len(pendentes),
            aplicados=aplicados,
            recusados=recusados,
            respondidos=self._responder_pendentes(agora),
        )

    # -- um pedido -------------------------------------------------------

    def _tratar(self, pedido: PedidoDaNuvem, agora: datetime) -> str | None:
        """Aplica ou recusa um pedido novo. Um já registrado só espera a resposta."""
        if self._uow.pedidos_remotos.buscar(pedido.id) is not None:
            return None  # `_responder_pendentes` cuida da resposta

        try:
            registro = self._aplicar(pedido, agora)
        except (_Recusa, GestorComercialError) as motivo:
            self._uow.rollback()
            registro = PedidoRemoto(
                id=pedido.id,
                tipo=str(pedido.dados.get("tipo") or "")[:30],
                status=RECUSADO,
                motivo=str(motivo)[:300],
                funcionario_id=pedido.dados.get("funcionario_id")
                if isinstance(pedido.dados.get("funcionario_id"), int)
                else None,
                processado_em=agora,
            )
        self._uow.pedidos_remotos.salvar(registro)
        self._uow.commit()  # a baixa (se houve) e o registro entram juntos
        self._falhas.pop(pedido.id, None)
        return registro.status

    def _aplicar(self, pedido: PedidoDaNuvem, agora: datetime) -> PedidoRemoto:
        d = pedido.dados
        if d.get("tipo") != TIPO_QUITACAO:
            raise _Recusa("Este tipo de pedido não é reconhecido pelo PDV.")
        funcionario_id = d.get("funcionario_id")
        if not isinstance(funcionario_id, int) or isinstance(funcionario_id, bool):
            raise _Recusa("O pedido não diz de qual funcionário é a quitação.")
        modo = d.get("modo")
        if modo not in (MODO_TOTAL, MODO_PARCIAL):
            raise _Recusa("O pedido não diz se a quitação é total ou parcial.")
        valor = self._valor_do_pedido(d) if modo == MODO_PARCIAL else None

        resultado = self._pagamentos.quitar_autorizado(
            funcionario_id, valor, self._usuario_do_app(), confirmar=False
        )
        return PedidoRemoto(
            id=pedido.id,
            tipo=TIPO_QUITACAO,
            status=APLICADO,
            funcionario_id=funcionario_id,
            valor=resultado.valor,
            saldo_depois=resultado.saldo_depois,
            quitacao_id=resultado.quitacao_id,
            processado_em=agora,
        )

    @staticmethod
    def _valor_do_pedido(dados: dict) -> Decimal:
        bruto = dados.get("valor")
        if not isinstance(bruto, str):
            raise _Recusa("O valor da quitação parcial não foi informado.")
        try:
            valor = Decimal(bruto.strip())
        except InvalidOperation:
            raise _Recusa("O valor da quitação parcial é inválido.") from None
        if not valor.is_finite() or valor <= 0 or valor != dinheiro(valor):
            raise _Recusa("O valor da quitação parcial é inválido.")
        return valor

    def _usuario_do_app(self) -> Usuario:
        usuario = self._uow.usuarios.buscar_por_nome(USUARIO_DO_APP)
        if usuario is None:
            # Inativo: não aparece no login e `login_como` recusa. Só existe para o
            # campo obrigatório `autorizado_por` dizer que a baixa veio do app.
            usuario = self._uow.usuarios.salvar(
                Usuario(nome=USUARIO_DO_APP, perfil=PerfilUsuario.GERENTE, ativo=False)
            )
        return usuario

    def _falha_inesperada(self, pedido: PedidoDaNuvem, agora: datetime) -> str | None:
        logger_do_app().exception("Erro inesperado ao aplicar o pedido %s do app", pedido.id)
        self._falhas[pedido.id] = self._falhas.get(pedido.id, 0) + 1
        if self._falhas[pedido.id] < TENTATIVAS_ATE_RECUSAR:
            return None  # fica para o próximo ciclo
        try:
            self._uow.pedidos_remotos.salvar(
                PedidoRemoto(
                    id=pedido.id,
                    tipo=str(pedido.dados.get("tipo") or "")[:30],
                    status=RECUSADO,
                    motivo="O PDV não conseguiu aplicar este pedido. Nada foi alterado.",
                    processado_em=agora,
                )
            )
            self._uow.commit()
        except Exception:  # noqa: BLE001
            self._uow.rollback()
            return None
        self._falhas.pop(pedido.id, None)
        return RECUSADO

    # -- a resposta ------------------------------------------------------

    def _responder_pendentes(self, agora: datetime) -> int:
        """Escreve no pedido, na nuvem, o que o PDV decidiu. Idempotente."""
        respondidos = 0
        for registro in self._uow.pedidos_remotos.listar_sem_resposta():
            campos: dict = {
                "status": registro.status,
                "motivo": registro.motivo,
                "valor_aplicado": None if registro.valor is None else f"{dinheiro(registro.valor):.2f}",
                "saldo_depois": None
                if registro.saldo_depois is None
                else f"{dinheiro(registro.saldo_depois):.2f}",
                "processado_em": registro.processado_em.isoformat(timespec="seconds"),
            }
            try:
                self._leitor.responder(self._colecao, registro.id, campos)
            except ErroDaNuvem as erro:
                logger_do_app().info("Resposta do pedido %s não subiu: %s", registro.id, erro)
                break
            registro.respondido_em = agora
            self._uow.commit()
            respondidos += 1
        return respondidos
