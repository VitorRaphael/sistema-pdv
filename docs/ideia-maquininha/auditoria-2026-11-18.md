# Auditoria da ideia "tudo na maquininha" — 2026-11-18

Pedido do Vitor: ler a ideia como gerente de T.I. e atacá-la sem cautela. Foram
cinco agentes, cada um com um papel, todos instruídos a ser hostis: programador
mobile sênior, desenvolvedor de maquininhas, gerente de T.I., arquiteto de
sistemas distribuídos e consultor fiscal e de negócio.

## A ideia original

Todo o sistema (atendente, dono e totem do cliente) rodando **apenas em
maquininhas de cartão** e celulares, em rede local, **sem PC e sem impressora**.
Uma maquininha seria o servidor do banco. Três perfis com senha (dono,
atendente, cliente), sem senha enquanto o dono não cadastrar. Um QR para entrar
via **Expo Go**, com servidor `npm expo` ligável por configuração. Numa segunda
fase, a nuvem para o dono ver à distância.

**Veredito: inviável como descrita.** O que dela se aproveita está em
[[docs/app-totem/README]] e [[docs/app-maquininha/README]].

## Nível de confiança — leia antes de citar qualquer coisa daqui

| Marca | Significa |
|---|---|
| **Verificado** | veio de fonte citada (documentação oficial) |
| **Hipótese** | conhecimento do agente, não conferido nesta sessão |

Os agentes fizeram poucas buscas e quase nenhum abriu páginas completas. Os
agentes de arquitetura e de T.I. **não pesquisaram na web**. Itens fiscais, de
LGPD, de hardware dos modelos e de preço são hipóteses.

## Resumo por papel

**Programador mobile.** Expo Go **inviável** como produção (verificado: só suporta o
SDK mais recente e quebra a cada release; não carrega código nativo próprio).
O servidor de desenvolvimento entrega o código do app a quem estiver no Wi-Fi.
Não existe `npm expo` num Android comum. Modo quiosque de verdade exige que o app
seja administrador do aparelho (verificado), o que não se consegue em maquininha.
Totem em tela de 5 polegadas: inviável.

**Desenvolvedor de maquininhas.** Stone, PagBank, Cielo e Mercado Pago aceitam app
de terceiros **por parceria/homologação** (verificado em documentação). Sideload
no terminal de produção é bloqueado (verificado no Mercado Pago; provável nos
demais). Cada SDK é proprietário: uma integração por adquirente. Servidor local
na maquininha: sem documentação que o permita. Totem: só com hardware do
adquirente (Stone AutoTEF, PagBank PagTotem). Custo, prazo e divisão de receita
**não foram levantados**. Getnet e Rede **não foram verificados**.

**Gerente de T.I.** Ponto único de falha e backup: **bloqueantes**. Backup só no
aparelho não é backup, a nuvem vira requisito de segurança. A regra "sem senha
enquanto o dono não cadastrar" faz o primeiro atendente ou cliente virar Dono. Menu
escondido não é controle de acesso. Falta trilha de auditoria (cancelamento e
desconto sem rastro é a fraude clássica). Suporte e atualização em campo: risco alto.

**Arquiteto de sistemas.** Servidor numa maquininha é a pior hospedagem para o
dado crítico. Dinheiro e comandas precisam de **um árbitro único**; P2P e CRDT
não garantem invariantes como "conta fechada não aceita item". Ordem dos eventos
deve vir do servidor, nunca do relógio do aparelho. Recomendou o **híbrido**: nó
local fixo (o PVD) + clientes finos com fila offline + nuvem como espelho.
Estimativa (confiança baixa a média): 6 a 10 semanas-pessoa para o híbrido; 16 a
30 para a versão pura. Rede: isolamento de clientes no Wi-Fi, IP que muda e
multicast filtrado podem inviabilizar o produto num restaurante real.

**Consultor fiscal e de negócio.** A "nota do consumo" não é documento fiscal;
cliente que não é MEI provavelmente precisa de NFC-e (certificado, emissor, guarda
do XML por 5 anos), hipótese a confirmar com contador. A ideia **já existe no
mercado** (Facil Pay, PlanoGestor, Saipos, Anota AI; preços citados: Saipos a
partir de R$ 240 por mês, Anota AI a partir de R$ 20, com fonte). A premissa
"mais barato" provavelmente é falsa para quem precisa de mais de dois aparelhos
(hipótese; falta cotação real). Dado de cartão nunca pode tocar o código do app.

## O que decide tudo, em ordem

1. O adquirente do pai do Vitor aceita app ou API em nuvem? (perguntar por escrito)
2. As lojas-piloto (pai e faculdade) são MEI? (perguntar ao contador)
3. O Wi-Fi do local permite comunicação entre os aparelhos?

## Decisão do Vitor (2026-11-18)

Aproveitar a ideia **dentro do Projeto Turing**, sem projeto novo ("Gestor Simplex"
não foi criado): o **tablet vira totem** e a **maquininha fica como terminal de
pagamento e, quando possível, atendente**, com o PVD como cérebro e a impressora.
