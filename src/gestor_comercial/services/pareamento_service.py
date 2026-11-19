"""O token que separa o celular do garçom de qualquer outro aparelho do Wi-Fi.

O Núcleo sobe um servidor HTTP em `0.0.0.0` enquanto o PDV está aberto (V2
Fase 1). Rede fechada de food truck não tem TLS nem login de usuário no
celular, então o que prova "este aparelho foi pareado pelo dono" é um segredo
opaco: o app o recebe uma vez, lendo o QR na tela do PDV, e o repete no header
`X-Token-Atendente` em toda chamada. Ver `docs/mobile/contrato-da-api.md`.

**Um de cada vez, de propósito.** Gerar um token novo invalida o anterior, e é
essa a ferramenta do dono quando um celular some ou sai da equipe: ele reabre a
tela de pareamento, gera outro QR e os aparelhos antigos param de ser aceitos
na hora. Uma lista de tokens ativos daria um botão a mais para o pai do Vitor
entender, e nenhum ganho — há um celular de atendente no food truck.

O token mora em `preferencias`, chave `token_atendente`, e não numa tabela
própria: é exatamente o tipo de estado leve para o qual a tabela foi feita (ver
`domain/preferencia.py`) e assim ele viaja na cópia de segurança junto com o
resto — trocar o `.db` de máquina não desparea o celular.

**Guardado em claro, e isto é uma decisão, não um esquecimento.** As senhas da
loja são hash porque são digitadas por gente e reaproveitadas noutros lugares;
este é um valor aleatório de 32 bytes que o PDV precisa conseguir MOSTRAR de
novo — o QR tem que poder ser reaberto para parear o segundo celular sem
desparear o primeiro. Um hash aqui obrigaria a gerar um token novo a cada
abertura da tela. Quem tem o arquivo do banco já tem o banco inteiro; o que o
token protege é a rede, não o disco.
"""

from __future__ import annotations

import hmac
import secrets

from gestor_comercial.repository.unit_of_work import UnitOfWork
from gestor_comercial.services.transacao import transacional

# `token_urlsafe(32)` devolve 43 caracteres de A-Z, a-z, 0-9, `-` e `_` — 256
# bits de entropia, e todos eles seguros dentro da URL `gestorcomercial://` do
# QR sem escapar nada. Cabe folgado nos 255 de `preferencias.valor`.
BYTES_DO_TOKEN = 32

# A chave na tabela `preferencias`. Constante e não literal solto, pelo mesmo
# motivo das outras (ver `preferencia_repository.py`): o nome digitado errado
# de um lado não daria erro — a leitura devolveria `None` e o servidor se
# comportaria como se ninguém nunca tivesse pareado, calado.
TOKEN_ATENDENTE = "token_atendente"


@transacional
class PareamentoService:
    """Gera, revoga e confere o token do app do atendente."""

    def __init__(self, uow: UnitOfWork) -> None:
        self.uow = uow

    def token_atual(self) -> str | None:
        """O token em vigor, ou `None` se nunca foi gerado (ou foi revogado)."""
        return self.uow.preferencias.obter(TOKEN_ATENDENTE)

    def existe_token(self) -> bool:
        return self.token_atual() is not None

    def gerar(self) -> str:
        """Cria um token novo e **descarta o anterior** na mesma gravação.

        Devolve o valor para a tela desenhar o QR. Commit próprio: gerar token
        não faz parte de nenhuma outra operação, e o QR não pode ser mostrado
        antes de o servidor já aceitar aquele valor.
        """
        token = secrets.token_urlsafe(BYTES_DO_TOKEN)
        self.uow.preferencias.definir(TOKEN_ATENDENTE, token)
        self.uow.commit()
        return token

    def revogar(self) -> None:
        """Apaga o token. Daqui em diante toda rota protegida responde 401.

        Revogar sem nunca ter gerado não é erro — é o estado que o dono queria.
        """
        self.uow.preferencias.remover_chave(TOKEN_ATENDENTE)
        self.uow.commit()

    def confere(self, token: str | None) -> bool:
        """`True` só se o token existir e bater.

        `compare_digest` e não `==`: sem ele, o tempo da comparação conta
        quantos caracteres já bateram, e quem está na mesma Wi-Fi pode
        adivinhar o token um caractere por vez.
        """
        atual = self.token_atual()
        if atual is None or not token:
            return False
        return hmac.compare_digest(atual, token)
