# Projeto Turing

Ecossistema de gestão para o food truck do meu pai. Nasceu como um PDV desktop
offline e hoje tem três partes:

| Parte | O que é | Situação |
|---|---|---|
| **Núcleo** (este código) | PDV desktop em Python, 100% offline, e servidor da rede local | V1 em produção; V2 Fase 1 em andamento |
| **App do Atendente** | React Native, o garçom lança na mesa pelo Wi-Fi | V2 Fase 2 |
| **Nuvem + App do Dono** | Firebase, dashboards e acesso remoto | V2 Fases 3 e 4 |

O mapa do ecossistema, com o porquê de cada parte, está em
[`Projeto Turing.md`](Projeto%20Turing.md).

## O Núcleo

PDV desktop standalone, feito para rodar 100% offline em uma máquina fraca no food truck do meu pai.

**Este é um projeto próprio e independente**, com seu próprio repositório e código-fonte — não é uma alteração do [Gestor Comercial](../GESTOR%20COMERCIAL) original (Java/Spring Boot). O que ele faz é portar as regras de negócio e a identidade visual já validadas do Gestor Comercial para uma stack Python. O projeto Java/Spring Boot continua existindo e não é tocado por este trabalho.

## Por quê

O Gestor Comercial original resolve o problema certo, mas sua arquitetura (Spring Boot + PWA em rede local) exige mais hardware e uma rede estável do que a máquina do food truck oferece. Em vez de esperar um SaaS completo amadurecer, este projeto entrega uma versão enxuta e real primeiro: um executável único, sem instalação, que funciona mesmo se o Wi-Fi cair no meio do expediente.

## Stack

| Camada | Tecnologia | Papel |
|---|---|---|
| Interface | **PySide6** | Telas desktop (Qt/LGPL), réplica visual do front-end web já validado |
| Regras de negócio | Python puro | Camada de serviços — troco, fechamento de caixa, cancelamentos |
| Persistência | **SQLAlchemy** + **Alembic** | ORM (equivalente ao JPA/Hibernate) + migrações versionadas de schema |
| Banco | **SQLite** | Arquivo local único, sem servidor de banco |
| Impressão | **python-escpos** | Comandos ESC/POS para a impressora térmica da comanda |
| Empacotamento | **PyInstaller** | Gera o `.exe` final para a máquina do food truck |

## Escopo da V1 (MVP)

Autenticação por PIN, Mesas, Comandas, Itens de Comanda, Pagamentos (com troco e consumo interno), Caixa (abertura/fechamento/sangria/reforço), Cardápio (Produtos/Categorias/Combos) e Impressão roteada por categoria.

**Fora da V1** (backlog, nesta ordem de prioridade): app mobile para atendentes, Controle de Estoque, Ficha Técnica.

Detalhes completos de requisitos, regras de negócio e diagramas em [`docs/nucleo-pdv/arquitetura.md`](docs/nucleo-pdv/arquitetura.md).

## Rodando localmente

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -e .
alembic upgrade head
python -m gestor_comercial.main
```

## Estrutura do projeto

Ver árvore completa e responsabilidade de cada camada em [`docs/nucleo-pdv/arquitetura.md`](docs/nucleo-pdv/arquitetura.md#árvore-de-pastas).

## Progresso

Acompanhado em [`docs/nucleo-pdv/TODO.md`](docs/nucleo-pdv/TODO.md).
