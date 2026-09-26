# Configurar o Firebase — o que só quem tem a conta pode fazer

> Parte do [[Projeto Turing]], V2 Fase 3. Este documento é a lista do que fazer
> no console, na ordem, e o que cada escolha significa depois.
>
> **Feito em 2026-09-26 para o projeto `projeto-turing`** (diário em
> [[docs/V2]] §"Fase 3, a ligação"). O que está aqui segue valendo para a
> máquina do pai, que ainda precisa da etapa 5, e para qualquer instalação
> nova.
>
> Enquanto nada disto for feito, o PDV abre e vende igual — o espelho fica
> desligado e diz o motivo no `gestor.log`. Isso é de propósito
> ([[docs/nuvem/README]]).

## 1. O projeto

1. <https://console.firebase.google.com> → **Adicionar projeto**.
2. Nome: `projeto-turing` (o id que o Google gerar, algo como
   `projeto-turing-4a91`, é o que vai em `projeto_id` mais adiante — anote).
3. Google Analytics: **desligado**. Não há nada aqui para ele medir, e ligá-lo
   acrescenta consentimento e dados de terceiros a um sistema que só guarda
   venda de food truck.

## 2. O Firestore

1. **Criar banco de dados** → **Edição Standard** (a Enterprise é a de
   pipelines e MongoDB, com endpoint diferente do que o `ClienteFirestore`
   fala) → ID `(default)` → modo **produção** (regras fechadas; quem abre a
   porta somos nós, na etapa 4). Os **backups programados** do último passo
   ficam desligados: é recurso do plano Blaze, e o histórico de verdade mora no
   SQLite da máquina do pai — a nuvem aqui é espelho, não fonte.
2. Local: `southamerica-east1` (São Paulo). **Não dá para mudar depois** —
   trocar de região é criar outro projeto e migrar tudo.
3. Não crie coleção nenhuma à mão. O espelho cria
   `restaurantes/{id}/vendas`, `/turnos` e `/movimentos` no primeiro envio.

## 3. A service account (a chave que o PDV usa)

1. Engrenagem → **Configurações do projeto** → aba **Contas de serviço**.
2. **Gerar nova chave privada** → baixa um `.json`.
3. Esse arquivo **não entra no repositório nem no `.exe`**. Ele vai só para a
   máquina do pai, na pasta da etapa 5.

> A chave dá escrita no Firestore do projeto para quem a tiver. Se ela vazar, o
> conserto é **revogar** em Contas de serviço e gerar outra — o espelho volta a
> funcionar trocando o arquivo, sem mexer em código. Enquanto a chave revogada
> estiver lá, os envios falham como **permanentes** e a fila guarda tudo
> pendente, sem perder venda nenhuma.

## 4. As regras de segurança

**Na prática esta etapa não dá trabalho:** as regras que o "modo de produção"
da etapa 2 instala são, letra por letra, as de baixo. Confira e siga.

O PDV escreve com a service account, que passa **por cima** das regras — elas
não protegem o espelho, protegem o app do dono (Fase 4), que vai ler
autenticado pelo Firebase Auth. Enquanto esse app não existe, a regra certa é a
que não deixa ninguém entrar:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{documento=**} {
      allow read, write: if false;
    }
  }
}
```

Na Fase 4 isso vira "só o dono lê, ninguém escreve" — a nuvem nunca escreve de
volta ([[docs/nuvem/README]]).

## 5. Ligar na máquina do pai

Criar a pasta `nuvem` **dentro da pasta de dados** do programa:

| Onde o programa roda | Pasta de dados |
|---|---|
| `.exe` instalado (o caso do pai) | `%APPDATA%\GestorComercial_V2\` |
| `.exe` no modo pendrive | a pasta do próprio `.exe` |
| Desenvolvimento | `~/.gestor_comercial/` |

Dentro dela:

```
nuvem/
  nuvem.json
  credencial.json      <- o .json baixado na etapa 3, renomeado
```

E o `nuvem.json`:

```json
{
  "projeto_id": "projeto-turing-4a91",
  "restaurante_id": "foodtruck"
}
```

- `projeto_id` é o id do projeto (o mesmo `project_id` que está dentro da
  credencial).
- `restaurante_id` é o dono do caminho `restaurantes/{id}/vendas`. É livre, mas
  **não mude depois**: mudar não move o que já subiu, e o dashboard passaria a
  enxergar um restaurante vazio ao lado de outro com o histórico todo. Por isso
  **a máquina do pai é `foodtruck` e mais ninguém**: a de desenvolvimento usa
  `dev`, porque o banco dela tem venda de teste e o `enfileirar_tudo` varre o
  passado inteiro — misturar os dois sujaria de forma permanente a coleção que
  o dashboard da Fase 4 vai ler.
- `credencial` é opcional; sem ele vale `credencial.json` ao lado. Um caminho
  relativo é resolvido a partir desta pasta, para o par andar junto quando a
  pasta é copiada.

No modo pendrive, pense duas vezes: ali a pasta de dados é a pasta do `.exe`, e
a chave viajaria junto com o pendrive.

## 6. Conferir que ligou

Abrir o programa e olhar o `gestor.log` (na mesma pasta de dados,
`logs/gestor.log`):

- `Espelho da nuvem no ar (restaurante foodtruck)` → ligou.
- `Espelho da nuvem desligado: ...` → a linha diz qual das cinco coisas faltou
  (arquivo, ids, credencial, `google-auth`, credencial ilegível).

Depois de um ciclo (até **2 minutos**), o console do Firestore deve mostrar
`restaurantes/foodtruck/vendas` com um documento por venda já fechada — o
espelho não sobe só o futuro, ele varre o que já existe no banco.

Se a internet estiver fora, nada disso é erro: a fila guarda, recua (1min, 2min,
4min… até uma hora) e volta sozinha. A venda **nunca** espera a nuvem.

## 7. Quando o `.exe` for gerado de novo

O `packaging/app.spec` já lista `google.oauth2.service_account` e
`google.auth.crypt` nos `hiddenimports`. Na prova de fumaça do build, conferir
no log do `.exe` que a linha do espelho aparece — se disser "o pacote
google-auth não está instalado" rodando do `.exe`, o empacotamento perdeu o
pacote e é ali que se conserta, não na máquina do pai.
