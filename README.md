# PDV Offline

Sistema de gestão feito para um negócio real: o food truck da minha família.
Começou como um PDV desktop offline e virou um ecossistema com app do garçom,
totem de autoatendimento, espelho na nuvem e app do dono.

> **Código proprietário: todos os direitos reservados.** O repositório é
> público só para leitura e avaliação. Não é open source; veja [`LICENSE`](LICENSE).

![Arquitetura do ecossistema](docs/imagens/arquitetura.png)

## As partes

| Parte | O que faz | Stack |
|---|---|---|
| **Núcleo (PDV desktop)** | Caixa, mesas, comandas, pagamentos, cardápio, relatórios e impressão térmica. Roda 100% offline numa máquina fraca. Em uso na loja. | Python, PySide6, SQLAlchemy + Alembic, SQLite, python-escpos |
| **Servidor da rede local** | API que o PDV sobe para os apps do salão, com pareamento por QR e token por aparelho. | FastAPI, uvicorn |
| **App do Atendente e Totem** | O garçom lança o pedido na mesa; o cliente monta o próprio pedido no tablet. Tudo pelo Wi-Fi da loja, sem internet. | React Native, Expo, TypeScript |
| **Nuvem e App do Dono** | Cópia assíncrona e de mão única das vendas encerradas; dashboards para o dono acompanhar de fora. | Firebase (Auth + Firestore) |

## Decisões de engenharia

- **O caixa nunca depende da internet.** A nuvem é um espelho assíncrono: se a
  rede cair, a venda continua e o envio é retomado depois.
- **Dinheiro é `Decimal` no PDV e `string` na API.** O app mobile nunca faz
  conta com dinheiro; quem calcula é o Núcleo.
- **Impressora com defeito não derruba venda.** A impressão roda isolada e roteada
  por categoria (cozinha, bar, balcão) em impressoras ESC/POS.
- **Feito para hardware fraco.** Nada de dependências pesadas no PDV; o
  executável é um `.exe` único gerado com PyInstaller.
- **Contrato antes da rota.** Toda mudança na API local começa no contrato
  documentado em [`docs/mobile/contrato-da-api.md`](docs/mobile/contrato-da-api.md).
- **Testado.** Milhares de testes (pytest no Núcleo, Jest no mobile) e
  migrações de banco versionadas com Alembic.

## Telas

| PDV: salão | PDV: comanda |
|---|---|
| ![Salão](docs/imagens/pdv-salao.png) | ![Comanda](docs/imagens/pdv-comanda.png) |

| Totem de autoatendimento | Dashboard mensal |
|---|---|
| ![Totem](docs/imagens/totem-cardapio.png) | ![Dashboard](docs/imagens/pdv-dashboard.png) |

<p align="center"><img src="docs/imagens/atendente-salao.png" alt="App do Atendente" width="260"></p>

Todas as telas são de um ambiente de teste com dados fictícios.

## Rodando localmente

```bash
# Núcleo (Python 3.11+)
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
gestor-comercial

# Testes
pytest -q

# App mobile
cd mobile
cp .env.example .env   # preencha a chave Web do Firebase (só o app do dono usa)
npm install && npx expo start
```

## Documentação

- Arquitetura e regras de negócio do PDV: [`docs/nucleo-pdv/arquitetura.md`](docs/nucleo-pdv/arquitetura.md)
- App mobile: [`mobile/README.md`](mobile/README.md)
- Nuvem: [`docs/nuvem/`](docs/nuvem/)

## Histórico

O projeto nasceu em agosto de 2026 como *Gestor Comercial Python*, uma
reescrita do meu PDV em Java/Spring Boot pensada para a máquina da loja, e foi
chamado de *Projeto Turing* quando ganhou os apps e a nuvem (é o nome que
aparece em vários commits). O histórico de commits é contínuo desde o primeiro dia.
