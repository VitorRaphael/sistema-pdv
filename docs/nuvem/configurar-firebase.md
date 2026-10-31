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

> **Conta dona do projeto:** `dono@exemplo.com`. É nela que o
> `projeto-turing` existe. Quem entra no Console com outra conta (por exemplo
> a `178515023+VitorRaphael@users.noreply.github.com`) vê só projetos de exemplo, sem o nosso. Na
> URL do Console isso aparece como `/u/1/` (segunda conta logada) em vez de `/u/0/`.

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
volta ([[docs/nuvem/README]]). **Feito em 2026-10-03**, e é a etapa 8 deste
documento: as regras de baixo continuam valendo para todo o resto do banco.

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

## 8. O app do dono (V2 Fase 4)

Esta etapa é a que abre a porta de leitura. Até ela ser feita, o app do dono
instala, abre e mostra exatamente o que falta — e o PDV continua vendendo e
espelhando igual, porque a service account passa por cima das regras.

### 8.1. O app Web

A configuração que o celular usa é a de um **app Web**, e não de um app
Android: quem fala com o Firebase aqui é o SDK JavaScript dentro do React
Native.

1. Engrenagem → **Configurações do projeto** → aba **Geral** → em "Seus apps",
   **Web** (o ícone `</>`).
2. Apelido: `App do dono`. **Não** marque o Firebase Hosting.
3. O console mostra um `firebaseConfig`. Copie quatro campos dele para
   `mobile/app.json` → `expo.extra.firebase`:

```json
"extra": {
  "firebase": {
    "apiKey": "AIza...",
    "authDomain": "projeto-turing.firebaseapp.com",
    "projectId": "projeto-turing",
    "appId": "1:000000000000:web:0000000000000000000000"
  }
}
```

> **Estes quatro valores não são segredo.** A configuração Web viaja dentro de
> qualquer app que a use, e o Google documenta isso: o que protege os dados são
> as regras da etapa 8.4 e o Auth, não o sigilo da `apiKey`. É por isso que ela
> pode ficar no repositório — ao contrário da chave da etapa 3, que dá
> **escrita** e nunca entra aqui.
>
> Os campos `databaseURL`, `storageBucket`, `messagingSenderId` e
> `measurementId` que o console mostra ficam de fora de propósito: são de
> produtos que este app não usa.

### 8.2. Ligar o login por e-mail e senha

**Criação** → **Authentication** → **Começar** → aba **Sign-in method** →
**E-mail/senha** → ativar. O "link de e-mail (login sem senha)" fica desligado.

Sem esta etapa o app diz, com estas palavras, que o login por e-mail e senha
não está ligado no projeto.

### 8.3. A conta do dono, e por que ela nasce aqui

Aba **Users** → **Adicionar usuário** → e-mail e senha do dono.

**Não existe cadastro dentro do app, de propósito.** Se existisse, qualquer
pessoa que instalasse o aplicativo poderia criar uma conta — e a etapa seguinte
é a única coisa entre uma conta e o faturamento da loja. Trocar a senha ou
tirar o acesso de alguém é feito aqui, no console, e vale na próxima abertura
do app.

Anote o **UID** que a lista mostra (algo como `k3Jd9...`): é o que a etapa 8.4
precisa.

### 8.4. O vínculo: qual loja esta conta lê

No **Firestore**, criar à mão **um** documento:

```
donos/{UID}        →  restaurante_id: "foodtruck"     (texto)
```

É o único documento criado à mão em todo o sistema, e ele faz duas coisas ao
mesmo tempo: o app **descobre** por ele qual loja ler, e as regras **conferem**
por ele quem pode ler. Sendo o mesmo documento, não há como a tela achar que
pode ler o que o banco vai recusar.

Na máquina de desenvolvimento o valor é `dev`, pela razão da etapa 5 — e é por
isso que o vínculo é dado e não código: o mesmo app, sem rebuild, lê a loja de
quem entrou.

Conta sem este documento entra e vê uma frase dizendo que falta criá-lo, **com
o UID escrito na tela** — é o número que se copia para cá.

### 8.5. As regras de segurança, agora com o dono dentro

Substituem as da etapa 4:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // O dono lê o próprio vínculo, e só o próprio.
    match /donos/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow write: if false;
    }

    // E lê o restaurante ao qual o vínculo dele aponta.
    match /restaurantes/{restaurante}/{documento=**} {
      allow read: if request.auth != null
        && get(/databases/$(database)/documents/donos/$(request.auth.uid))
             .data.restaurante_id == restaurante;
      allow write: if false;
    }

    match /{documento=**} {
      allow read, write: if false;
    }
  }
}
```

Três coisas aqui são decisão, e não formalidade:

- **`allow write: if false` em tudo, inclusive para o dono.** O espelho é de
  mão única ([[docs/nuvem/README]]): a verdade mora no SQLite da máquina do pai.
  Escrita pela nuvem criaria uma segunda verdade sobre o mesmo dinheiro, e um
  app que pudesse apagar venda do espelho seria um app que pode esconder venda
  do histórico. Quem escreve é a service account, que não passa pelas regras.
- **O dono não lê `donos/` dos outros.** `uid == uid` é o que impede que uma
  conta liste quem mais tem acesso.
- **A regra lê o vínculo com `get()`.** Cada consulta do app custa essa leitura
  a mais; o Firestore a cobra como leitura de documento. É o preço de o
  restaurante ser dado em vez de código, e com um dono e um restaurante ele é
  irrelevante.

### 8.6. Conferir que ligou

Abrir o app → **Dono** → entrar. A tela que aparece é **provisória** e é a
prova da ligação: ela diz o `restaurante_id` da conta, conta quantas vendas,
turnos e movimentos existem no espelho e mostra a última venda com o valor
**como o espelho gravou** (texto, duas casas).

- "O Firestore recusou a leitura" → etapa 8.5 não aplicada, ou o
  `restaurante_id` do documento aponta para outra loja.
- "não está ligada a nenhuma loja" → falta a etapa 8.4 (o UID está na tela).
- "Falta configurar o Firebase" → falta a etapa 8.1, e a tela lista o campo.

O menu de verdade do app do dono ainda vai ser projetado; o alicerce (porta de
entrada, login, vínculo e leitura) é o que esta fase entregou.

### Feito em 2026-10-26 (8.1 a 8.6)

App Web `App do dono` registrado, e-mail/senha ligado, conta do dono criada
(e-mail dedicado, só para este uso), `donos/{UID}` apontando para `dev`, regras
da 8.5 publicadas. A prova da 8.6 passou no celular, pelo Expo Go: loja `dev`,
18 vendas, 5 turnos, 4 movimentos, última venda `R$ 8.00` (`venda-9`). O
`restaurante_id` da máquina do pai (`foodtruck`) continua para quando ela for
ligada. No mesmo dia o app subiu do Expo SDK 57 para o **58**, porque o Expo Go
da loja só abre o SDK atual.


## 9. Quitação de consumo pelo app do dono (opcional, V2 Fase 4)

Só vale se o dono for quitar o consumo dos funcionários pelo celular. Sem esta
etapa, nada muda: o app continua só de leitura e o PDV não lê nada da nuvem.

### 9.1 As regras do Firestore

O app passa a poder **criar** pedidos — e só criar. As regras completas, já com
isso, estão no arquivo **[`firestore.rules`](firestore.rules)** (desta mesma pasta).
Não há mais trecho para encaixar no meio das regras antigas, que é onde se erra:

1. Abra `docs/nuvem/firestore.rules` e copie o arquivo **inteiro**.
2. No console do Firebase: **Firestore Database → Regras**. Apague o que está lá
   e cole. O arquivo substitui as regras da etapa 8.5.
3. Clique em **Publicar**. (O console tem um botão de simulação na mesma tela; se
   quiser, use-o para uma conta qualquer tentando gravar em `restaurantes/dev/vendas`:
   tem que dizer "negado".)

O que isso garante, e o que não: o dono não consegue criar um pedido já "APLICADO",
nem com campo a mais, nem mudar um pedido depois (um segundo `setDoc` no mesmo id é
`update`, negado). Quem **não** é garantido é o valor caber no saldo — a regra confere
só a forma (`"12.50"`). Isso é do PDV, que valida na hora de aplicar e recusa com o
motivo escrito.

> **A ordem dos blocos não importa.** No Firestore as permissões se SOMAM (basta uma
> regra liberar), e o `allow write: if false` do bloco genérico de
> `restaurantes/{restaurante}/{documento=**}` não bloqueia o `create` de `pedidos` —
> ele só deixa de liberar. É isso que mantém todo o resto do espelho sem escrita.

### 9.2 Ligar no PDV

No `nuvem.json` da máquina do PDV, acrescente `"quitacao_remota": true`. Só o
booleano `true` liga; ausente, `"true"` ou `1` deixam desligado. Com a chave ligada
o PDV passa a olhar a coleção `pedidos` a cada 30 segundos (uma consulta com
filtro, que quase sempre volta vazia), e o `gestor.log` registra "Quitação de
consumo pelo app do dono: LIGADA".

A quitação aparece no extrato do funcionário como autorizada por **"Dono (app)"**:
um usuário criado inativo na primeira quitação, que não aparece no login e não
consegue entrar no PDV.

### Feito em 2026-10-31 (9.1)

As regras de `docs/nuvem/firestore.rules` (as de 26/10 mais `pedidos`) foram **publicadas** no
console do Firebase, em Firestore Database → Regras, projeto `projeto-turing`. A conferência
passou no celular: a seção "Conexão com a nuvem" do Início continuou lendo 18 vendas, 5 turnos
e 4 movimentos (última venda `R$ 8.00`, `venda-9`), ou seja, a leitura do dono não foi afetada.
O bloco de `pedidos` ainda **não foi exercitado**: isso só acontece quando o app mandar uma
quitação, e depende do PDV novo no Windows e da chave `quitacao_remota` (9.2, ainda por fazer).

Duas coisas que esse teste mostrou e que valem para a próxima sessão:

* O topo do Início (faturamento, gráfico, consumo) só enche quando o **PDV novo** publicar
  `metricas` e `consumo`. Com o PDV antigo, o app só tem a seção "Conexão com a nuvem".
* O espelho do Windows só tem dados antigos (a última venda é de 2026-09-22 e o gráfico de
  gravações do Firebase não mostra escrita de 27 a 30/10). Com o PDV novo ligado, as métricas
  dos últimos dias sobem em lotes de 10 dias por ciclo, do mais novo para o mais velho.
