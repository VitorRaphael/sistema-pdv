"""As quatro rotas do contrato v1: saúde, cardápio, mesas e pedidos.

Nenhuma delas tem regra de negócio dentro. Elas fazem três coisas: conferir o
token, traduzir JSON em chamada de service e traduzir o resultado em JSON. Toda
recusa ("sem caixa aberto", "produto arquivado", "comanda fechada") continua
saindo dos mesmos services que a tela do PDV usa, e vira status HTTP no
`api/erros.py`. É o que garante que o celular e o balcão nunca discordem sobre
o que pode ser vendido.

O que **não** está aqui, de propósito (ver o fim do contrato): pagamento,
fechamento de conta, cancelamento de item, caixa e relatórios. Tudo que pede
olho humano e senha de gerente continua só no PDV.
"""

from __future__ import annotations

from collections.abc import Iterator
from decimal import Decimal

from fastapi import APIRouter, Depends, Header, Request, Response

from gestor_comercial.api import schemas
from gestor_comercial.api.avisos import avisar_sem_quebrar
from gestor_comercial.api.contexto import ContextoDaRequisicao
from gestor_comercial.services.exceptions import NaoAutorizadoError, RegraDeNegocioError

# O header do contrato. O app o manda em toda chamada protegida.
HEADER_DO_TOKEN = "X-Token-Atendente"

roteador = APIRouter(prefix="/api/v1")


def contexto_da(request: Request) -> Iterator[ContextoDaRequisicao]:
    """Abre o contexto desta requisição e o fecha quando a resposta sai.

    Dependência **síncrona** (e não middleware `async`), de propósito: o
    FastAPI roda dependência e rota síncronas na MESMA thread do pool, então a
    `Session` nasce, trabalha e morre num lugar só. Aberta no laço de eventos e
    usada na thread do pool, ela atravessaria fronteira de thread a cada
    chamada — que é exatamente o defeito que este pacote existe para evitar.

    A fábrica vem de `app.state` e não de uma global: é ela que a suíte troca
    pela versão amarrada ao banco em memória.
    """
    with request.app.state.abrir_contexto() as contexto:
        yield contexto


def exigir_token(
    x_token_atendente: str | None = Header(default=None),
    contexto: ContextoDaRequisicao = Depends(contexto_da),
) -> ContextoDaRequisicao:
    """Barra quem não tem o token do pareamento.

    Devolve o contexto para a rota não precisar pedi-lo duas vezes. Ausente e
    errado dão o mesmo 401 com a mesma mensagem, de propósito: distinguir os
    dois contaria a quem está na Wi-Fi se já existe pareamento neste PDV.
    """
    if not contexto.pareamento.confere(x_token_atendente):
        raise NaoAutorizadoError(
            "Este aparelho não está pareado com o caixa. Leia o QR de pareamento."
        )
    return contexto


@roteador.get("/saude", response_model=schemas.Saude)
def saude(contexto: ContextoDaRequisicao = Depends(contexto_da)) -> schemas.Saude:
    """Ping. **Fora da regra do token**, e é a única — o app precisa poder
    perguntar "é aqui?" antes de ter qualquer segredo para mandar."""
    return schemas.Saude(
        loja=contexto.loja.dados_da_loja().nome,
        pareado=contexto.pareamento.existe_token(),
    )


@roteador.get("/cardapio", response_model=schemas.Cardapio)
def cardapio(contexto: ContextoDaRequisicao = Depends(exigir_token)) -> schemas.Cardapio:
    """O cardápio vendável agora, com as categorias e subdivisões para agrupar.

    As categorias saem da lista de produtos, e não de `listar_categorias_ativas()`:
    categoria ativa mas sem nenhum produto vendável viraria uma aba vazia no
    celular, e o garçom tocaria nela no meio do atendimento para não achar nada.
    """
    produtos = contexto.cardapio.listar_produtos_para_lancamento()

    categorias: dict[int, schemas.CategoriaDoCardapio] = {}
    subcategorias_vistas: dict[int, set[int]] = {}
    for produto in produtos:
        categoria = produto.categoria
        if categoria.id not in categorias:
            categorias[categoria.id] = schemas.CategoriaDoCardapio(
                id=categoria.id, nome=categoria.nome
            )
            subcategorias_vistas[categoria.id] = set()
        sub = produto.subcategoria
        if sub is not None and sub.id not in subcategorias_vistas[categoria.id]:
            subcategorias_vistas[categoria.id].add(sub.id)
            categorias[categoria.id].subcategorias.append(
                schemas.SubcategoriaDoCardapio(id=sub.id, nome=sub.nome)
            )

    return schemas.Cardapio(
        categorias=list(categorias.values()),
        produtos=[
            schemas.ProdutoDoCardapio(
                id=produto.id,
                nome=produto.nome,
                preco=schemas.reais(produto.preco),
                descricao=produto.descricao,
                categoria_id=produto.categoria_id,
                subcategoria_id=produto.subcategoria_id,
                is_combo=produto.is_combo,
            )
            for produto in produtos
        ],
    )


@roteador.get("/cardapio/fotos", response_model=schemas.FotosDoCardapio)
def fotos_do_cardapio(
    contexto: ContextoDaRequisicao = Depends(exigir_token),
) -> schemas.FotosDoCardapio:
    """As fotos que o dono já cadastrou no PDV, por id de produto. Só leitura."""
    from gestor_comercial.nuvem.cardapio import foto_em_base64
    from gestor_comercial.services.imagem_service import resolver_caminho_thumbnail

    fotos: dict[str, str] = {}
    for produto in contexto.cardapio.listar_produtos_para_lancamento():
        caminho = resolver_caminho_thumbnail(produto.imagem_path)
        texto = foto_em_base64(caminho) if caminho is not None else None
        if texto is not None:
            fotos[str(produto.id)] = texto
    return schemas.FotosDoCardapio(fotos=fotos)


@roteador.get("/mesas", response_model=schemas.Mesas)
def mesas(contexto: ContextoDaRequisicao = Depends(exigir_token)) -> schemas.Mesas:
    """O salão como o PDV o vê: número, situação, e a conta em aberto de cada uma."""
    em_uso = contexto.comandas.comandas_em_uso_por_mesa()
    salao = []
    for mesa in contexto.comandas.listar_mesas():
        comanda = em_uso.get(mesa.id)
        total = (
            contexto.comandas.calcular_total(comanda.id) if comanda is not None else Decimal("0")
        )
        salao.append(
            schemas.MesaDoSalao(
                id=mesa.id,
                numero=mesa.numero,
                status=mesa.status.value,
                comanda_id=comanda.id if comanda is not None else None,
                total=schemas.reais(total),
            )
        )
    return schemas.Mesas(mesas=salao)


@roteador.post("/pedidos", response_model=schemas.PedidoAceito, status_code=201)
def lancar_pedido(
    pedido: schemas.Pedido,
    request: Request,
    response: Response,
    contexto: ContextoDaRequisicao = Depends(exigir_token),
) -> schemas.PedidoAceito:
    """Lança os itens numa comanda e manda o que for novo para a produção.

    A ordem aqui é deliberada e é a regra 2 do contrato feita em código:
    **gravar primeiro, imprimir depois**. Quando a impressão é alcançada, a
    venda já está commitada — daí a falha do papel voltar como campo dentro do
    201, e não como erro.
    """
    _exigir_senha_de_login(contexto, pedido.pin)
    _assumir_operador_do_turno(contexto)

    comanda = _comanda_do_pedido(contexto, pedido)
    if pedido.funcionario_id is not None:
        contexto.comandas.definir_atendente(comanda.id, pedido.funcionario_id)

    for item in pedido.itens:
        contexto.comandas.lancar_item(
            comanda_id=comanda.id,
            produto_id=item.produto_id,
            quantidade=item.quantidade,
            observacao=item.observacao,
        )

    impressao = _imprimir_a_producao(contexto, comanda.id)

    painel = contexto.comandas.painel_da_comanda(comanda.id)

    # O caminho de volta, DEPOIS de gravar e imprimir e ANTES de responder:
    # quando a tela do PDV reagir, o que ela vai ler do banco já é o estado
    # final deste pedido. Nunca levanta — ver `api/avisos.py`.
    avisar_sem_quebrar(request.app.state.avisar_pedido, comanda.id)

    response.status_code = 201
    return schemas.PedidoAceito(
        comanda_id=comanda.id,
        origem="BALCAO" if comanda.mesa_id is None else "MESA",
        itens_lancados=len(pedido.itens),
        total=schemas.reais(painel.total),
        impressao=impressao,
    )


def _exigir_senha_de_login(contexto: ContextoDaRequisicao, pin: str) -> None:
    """A Senha de Login da loja (Nível 1). Errada → 401, como o contrato diz."""
    if not contexto.loja.senha_login_confere(pin):
        raise NaoAutorizadoError("Senha inválida.")


def _assumir_operador_do_turno(contexto: ContextoDaRequisicao) -> None:
    """Põe na sessão quem abriu o caixa — é em nome dele que a venda é gravada.

    Sem caixa aberto, 409 com a mesma frase que a tela do PDV mostra: o garçom
    precisa ler "não há caixa aberto" e ir avisar o balcão, não "erro 500".

    `aberto_por_id` é anulável (turno aberto antes de a coluna existir). Nesse
    caso não há operador para assumir, e recusar é o certo: gravar venda sem
    `usuario_id` é impossível — a coluna é NOT NULL — e inventar um usuário
    qualquer sujaria o relatório do turno.
    """
    caixa = contexto.uow.caixas.buscar_aberto()
    if caixa is None:
        raise RegraDeNegocioError(
            "Não há caixa aberto. Abra o caixa antes de iniciar uma comanda."
        )
    operador = (
        contexto.uow.usuarios.buscar_por_id(caixa.aberto_por_id)
        if caixa.aberto_por_id is not None
        else None
    )
    if operador is None:
        raise RegraDeNegocioError(
            "O turno aberto não tem operador registrado. Feche e reabra o caixa no PDV."
        )
    contexto.auth.assumir_operador_do_turno(operador)


def _comanda_do_pedido(contexto: ContextoDaRequisicao, pedido: schemas.Pedido):
    """Mesa ou comanda — uma das duas, nunca as duas, nunca nenhuma.

    Recusar a combinação em vez de eleger um vencedor é proposital: "mandei
    mesa 12 e comanda 41" é um bug do app, e resolver na marra gravaria o
    pedido na conta errada de um cliente de verdade.
    """
    if (pedido.mesa_id is None) == (pedido.comanda_id is None):
        raise RegraDeNegocioError("Informe a mesa OU a comanda do pedido, nunca as duas.")

    if pedido.mesa_id is not None:
        return contexto.comandas.abrir_por_mesa(pedido.mesa_id)

    # Sem conferir o status aqui: quem recusa comanda fechada, em conferência
    # ou cancelada é `lancar_item`, com a mesma frase que o operador lê na tela
    # do PDV. Repetir a checagem criaria uma segunda verdade sobre a mesma
    # regra, e seria ela a divergir na primeira manutenção.
    return contexto.comandas.buscar(pedido.comanda_id)


def _imprimir_a_producao(
    contexto: ContextoDaRequisicao, comanda_id: int
) -> schemas.ResultadoDaImpressao:
    """Imprime o que a cozinha ainda não viu e relata sem nunca levantar.

    A venda já está gravada quando isto roda. Qualquer exceção daqui para baixo
    — impressora sumida, driver travado, disco cheio ao guardar na fila — viraria
    um 500 sobre um pedido que **foi aceito**, e o app repetiria o envio,
    duplicando a comanda do cliente. Por isso o `except` largo: o registro
    técnico vai para o `gestor.log` e o garçom recebe o âmbar.

    `enfileirado` é medido, não adivinhado: conta-se a fila de contingência
    antes e depois. Cresceu, o cupom está guardado e o operador reimprime pelo
    PDV; não cresceu com falha, nem para a fila deu (categoria sem impressora
    configurada, por exemplo) e a mensagem do Núcleo diz qual é o caso.
    """
    from gestor_comercial.core.resilience import logger_do_app

    try:
        fila_antes = len(contexto.impressao.listar_fila())
        resultados = contexto.impressao.imprimir_comanda(comanda_id)
    except Exception:  # noqa: BLE001 — ver a docstring: 201 já foi decidido
        logger_do_app().exception("Falha ao imprimir pedido vindo do app do atendente")
        return schemas.ResultadoDaImpressao(
            sucesso=False,
            enfileirado=False,
            mensagem="O pedido foi registrado, mas não foi possível imprimir. Avise a cozinha.",
        )

    falhas = [resultado for resultado in resultados if not resultado.sucesso]
    if not falhas:
        return schemas.ResultadoDaImpressao(sucesso=True)

    enfileirado = len(contexto.impressao.listar_fila()) > fila_antes
    return schemas.ResultadoDaImpressao(
        sucesso=False,
        enfileirado=enfileirado,
        mensagem=" ".join(falha.erro for falha in falhas if falha.erro) or None,
    )
