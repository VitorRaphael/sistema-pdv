# Máquinas de cartão no Turing — atendente e mini-totem (ideia, 2026-11-18)

> **Atualização 2026-11-26:** o adquirente é a **PagBank** e o modelo é a **Moderninha
> Smart 2 (Sunmi P2, Android 11)**. A pesquisa específica, o desenho e o roteiro da
> parceria estão em [[docs/app-maquina/README|App Máquina]]. Este arquivo fica como
> registro histórico da ideia.

> Parte do [[Projeto Turing]]. Estado: **ideia registrada e já auditada; só a
> parte da cobrança é viável hoje, e por outro caminho.** O app do totem em
> tablet está em [[docs/app-totem/README]]. A auditoria completa em
> [[docs/ideia-maquininha/auditoria-2026-11-18]].

## A ideia como o Vitor a descreveu

1. **Atendente na maquininha:** o app do atendente roda nas máquinas de cartão, e a
   cobrança da conta acontece ali mesmo, com "Gerar conta" para a pré-conta.
2. **Mini-totem na maquininha:** a mesma máquina serve de totem pequeno para o
   cliente pedir e pagar.
3. **Dono sem computador** (ideia original, hoje descartada): abrir caixa, despesas
   e fechamento escondidos na própria maquininha, com servidor local nela.

## O que a auditoria concluiu (cinco papéis, todos hostis)

| Parte da ideia | Veredito | Por quê |
|---|---|---|
| App próprio **rodando dentro** da maquininha | Só por parceria | Stone, PagBank, Cielo e Mercado Pago só aceitam app de terceiros por parceria e homologação; o dono não instala sozinho (verificado em documentação oficial) |
| Maquininha como **servidor** | **Inviável** | Android 7.1 a 11, pouca memória, bateria pequena, o sistema mata processos; se cai, a loja para |
| **Expo Go** como distribuição | **Inviável** | só suporta o SDK mais recente, não carrega módulo nativo, expõe o código pelo servidor de desenvolvimento |
| Mini-totem na maquininha de balcão | **Inviável** | tela pequena, sem modo quiosque garantido; adquirentes têm terminais próprios para autoatendimento (Stone AutoTEF, PagBank PagTotem) |
| Atendente na maquininha, **cobrando via API em nuvem** | **Possível** | o app fica no celular; a maquininha só cobra |
| Dono vendo tudo | **Já existe** | app do dono + nuvem |

## O que fica de pé: a maquininha como terminal de pagamento

Em vez de **hospedar** o app, a maquininha **cobra** a pedido do PVD, pela API
em nuvem do adquirente (Stone Connect, Mercado Pago Point API e similares):

```
App do atendente (celular) ─► PVD ─► API do adquirente ─► maquininha do dono (cobra)
```

Isso mantém o PVD como autoridade e a impressora no PVD. Nenhuma dessas APIs foi
testada; ver [[docs/app-totem/pagamento]] para o que é verificado e o que é hipótese.

## Caminho de menor risco, em ordem

1. Descobrir o adquirente e o modelo da maquininha do pai do Vitor.
2. Perguntar por escrito ao comercial: API em nuvem para sistema de vendas, custo, prazo, e se app próprio no terminal é possível.
3. Só depois decidir entre cobrança por API e parceria para app no terminal.

## Dependência comercial (honesta)

Qualquer app **dentro** da maquininha depende de parceria revogável, de uma
integração por adquirente e de homologação. O adquirente é também concorrente:
já existem PDVs rodando em Cielo LIO e Laranjinha (Facil Pay, PlanoGestor), e o
argumento "sem PC e sem impressora" é o deles.

## Perguntas em aberto

- Qual adquirente e qual modelo de terminal?
- O Wi-Fi da loja permite que os aparelhos conversem entre si? (muitos roteadores bloqueiam)
- A conta fecha? (uma maquininha extra por atendente pode custar mais que um PC usado; precisa de cotação real)
