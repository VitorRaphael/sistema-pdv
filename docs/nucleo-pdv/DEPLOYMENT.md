# DEPLOYMENT — o .exe de produção

## Em uma linha

```
.venv\Scripts\python.exe packaging\gerar_exe.py
```

Roda a suíte, gera `dist\GestorComercial.exe` com o cardápio e as fotos
embutidos, abre o `.exe` de verdade numa pasta de usuário descartável para
provar que ele sobe, monta a pasta `App_Pendrive\` (o `.exe` + o banco limpo +
as fotos) e prova que ela roda sozinha de qualquer lugar. Termina com **BUILD
APROVADO** ou **BUILD REPROVADO** e o motivo. Nenhum passo manual.

Com vendas de teste no banco de trabalho (o build recusa — abaixo):

```
.venv\Scripts\python.exe tools\limpar_vendas.py
.venv\Scripts\python.exe packaging\gerar_exe.py
```

Ou, sem fechar o programa nem mexer no banco de trabalho, a partir de uma cópia
limpa: `tools\limpar_vendas.py --banco <cópia>` e depois
`packaging\gerar_exe.py --origem <cópia>` (a cópia precisa de
`uploads\thumbnails\` ao lado, com as fotos).

---

## O que o .exe leva dentro

| Item | De onde vem |
|---|---|
| Código + dependências (PySide6, SQLAlchemy, Alembic, python-escpos) | análise do PyInstaller |
| `alembic.ini` + `migrations/` | raiz do repo |
| Fonte da marca + `app_icon.ico` | `resources/` |
| **Semente do banco** (`banco_seed.db` + fotos) | o seu banco de trabalho, `~/.gestor_comercial/`, **no momento do build** |

A semente é tirada do banco que você usa no dia a dia em desenvolvimento. Para
mudar o cardápio que vai para o pai: abra o programa em dev
(`python -m gestor_comercial.main`), edite, e gere o `.exe` de novo.

### O build recusa a semente (e para) quando

- o banco tem **movimento de venda** (caixa, comanda, pagamento…) — a semente é
  só cadastro. Um teste feito na tela antes do build faria o programa do pai
  nascer com vendas que não aconteceram. Nada é apagado: a mensagem diz quais
  tabelas têm linhas, e a decisão de limpar é sua — `tools\limpar_vendas.py`
  (feche o programa antes; ele guarda uma cópia do banco de antes ao lado, apaga
  só as vendas e a numeração de caixa e comanda volta ao 1);
- um produto aponta para uma **foto que não está em disco**;
- o banco está **corrompido** ou com referência quebrada.

A cópia usa a API de backup do SQLite, a partir de uma conexão somente leitura:
pega também o que ainda está no `-wal` (medido em 2026-09-16: uma cópia só do
`.db` teria levado 182 produtos em vez de 188 e 169 fotos em vez de 177) e não
consegue alterar o seu banco.

---

## Onde o .exe grava

```
%APPDATA%\GestorComercial_V2\
├── gestor_comercial.db        ← vendas, cardápio, senhas
├── uploads\thumbnails\        ← fotos dos produtos
├── backups\                   ← cópia automática a cada fechamento de caixa
├── logs\gestor.log            ← caixa-preta (erros, boot, "Janela principal aberta")
└── cupons\                    ← impressora tipo ARQUIVO
```

- **Primeira abertura** (pasta sem banco): as fotos e depois o banco são
  copiados da semente. Se a energia cair no meio, a abertura seguinte refaz do
  zero — o banco só aparece depois de todas as fotos gravadas.
- **Todas as outras aberturas**: o banco existente é usado como está. A semente
  nunca mais é lida, e nunca sobrescreve nada.
- **A pasta do .exe antigo** (`%USERPROFILE%\.gestor_comercial\`, do build de
  2026-09-01) não é lida, não é apagada e não serve de reserva. A variável
  `GESTOR_COMERCIAL_DB` também é ignorada pelo `.exe` — ela só vale rodando do
  código-fonte.

Desinstalar o programa não apaga `%APPDATA%\GestorComercial_V2\`.

### Modo portátil: `gestor_comercial.db` ao lado do `.exe`

Se existe `gestor_comercial.db` **na mesma pasta do `.exe`**, a pasta de dados
é a própria pasta do `.exe` — banco, fotos (`uploads\thumbnails\`), `backups\`,
`logs\` e `cupons\` ficam ali, e `%APPDATA%` não é lido nem criado. É a pasta
`App_Pendrive\`:

```
App_Pendrive\
├── GestorComercial.exe
├── gestor_comercial.db        ← o cardápio, sem venda nenhuma (é a semente)
├── uploads\thumbnails\        ← fotos dos produtos
└── LEIA-ME.txt                ← o que o pai precisa saber, em uma tela
```

O caminho é lido do `.exe` em execução, nunca gravado: a pasta funciona no
pendrive (qualquer letra), copiada para `C:\` ou movida depois. É a pasta do
`.exe`, não a pasta atual do processo — um atalho com "Iniciar em" apontando
para outro lugar não troca o banco. Sem o banco ao lado (o `.exe` sozinho, ou o
instalado em `Program Files`), vale `%APPDATA%` como acima.

Rodar **direto do pendrive** funciona, mas o banco de vendas grava nele: tirar o
pendrive com o programa aberto pode perder a venda em andamento. O recomendado é
copiar a pasta inteira para o disco da máquina (ex.: `C:\GestorComercial\`).

O `gerar_exe.py` recusa sobrescrever uma `App_Pendrive` cujo banco já tenha
venda — se alguém usou o programa de dentro dela, as vendas são dela.

---

## Levar para a máquina do pai

1. Copie a pasta **`App_Pendrive` inteira** para o pendrive.
2. Na máquina do pai, copie a pasta para o disco, fora do OneDrive (ex.:
   `C:\GestorComercial\`), e dê duplo clique no `.exe`. O SmartScreen pode
   avisar ("Windows protegeu seu PC" → Mais informações → Executar assim
   mesmo): é esperado num `.exe` sem assinatura.
3. Siga `docs/checklist-maquina-limpa.md`.

(O caminho antigo continua valendo: copiar **só** `dist\GestorComercial.exe`,
que cria o banco em `%APPDATA%` a partir da semente embutida.)

### Instalador (opcional)

Com o Inno Setup instalado:

```
ISCC.exe packaging\instalador.iss
```

Gera `packaging\output\GestorComercial-Setup.exe` (atalho no Menu Iniciar e na
Área de Trabalho, com o mesmo identificador de barra de tarefas do programa).

---

## Liberar o celular e o totem no firewall do Windows (só rede privada)

O PDV abre o servidor da rede local na porta **8000** (ou na primeira livre até
**8010**), em todas as placas (`0.0.0.0`). O Firewall do Windows Defender
bloqueia entrada por padrão: sem liberar, o PDV vende normalmente, mas o QR
aparece e o celular do atendente e o tablet do totem dizem que não acham o
caixa. Libere **só no perfil Privado**: no Público (Wi-Fi de rua, celular
roteando) a API do caixa ficaria aberta para quem estiver na mesma rede.

1. **A Wi-Fi do food truck tem que estar como rede Privada.** Configurações →
   Rede e Internet → Wi-Fi → (nome da rede) → *Tipo de perfil de rede*:
   **Privada**. Regra de rede privada não vale numa rede marcada como Pública.
   No PowerShell: `Get-NetConnectionProfile` mostra `NetworkCategory`; para
   trocar, como administrador,
   `Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private`.
2. **Na primeira abertura do `.exe`** o Windows pergunta sobre o firewall
   ("O Firewall do Windows Defender bloqueou alguns recursos deste
   aplicativo"): marque **só Redes privadas** e clique em *Permitir acesso*.
   Essa liberação é pelo caminho do `.exe`: mover a pasta (do pendrive para
   `C:\GestorComercial\`, por exemplo) faz o Windows perguntar de novo.
3. **Se a pergunta foi fechada sem permitir, ou para não depender do caminho do
   `.exe`**, crie a regra pelas portas. PowerShell como administrador:

   ```
   New-NetFirewallRule -DisplayName "Projeto Turing - celular (8000-8010)" -Direction Inbound -Protocol TCP -LocalPort 8000-8010 -Action Allow -Profile Private
   ```

   O mesmo pelo Prompt de Comando (administrador):

   ```
   netsh advfirewall firewall add rule name="Projeto Turing - celular (8000-8010)" dir=in action=allow protocol=TCP localport=8000-8010 profile=private
   ```

   Para conferir: `Get-NetFirewallRule -DisplayName "Projeto Turing*" | Get-NetFirewallPortFilter`.
   Para desfazer: `Remove-NetFirewallRule -DisplayName "Projeto Turing - celular (8000-8010)"`.
4. **Prova, do próprio celular, na Wi-Fi da loja:** abra no navegador o
   endereço que aparece embaixo do QR (Configurações → Atendimento pelo
   Celular) seguido de `/api/v1/saude`, por exemplo
   `http://192.168.0.12:8000/api/v1/saude`. Tem que aparecer um texto com
   `versao_contrato` e o nome da loja. Se não carrega, é firewall ou rede; se o
   endereço embaixo do QR é `127.0.0.1`, a máquina não está em rede nenhuma.

---

## Roteiro da próxima instalação na loja (pós-auditoria, 2026-11)

Faça nesta ordem, com o Vitor presente. A seção do firewall (acima) já traz os
comandos; aqui só se diz quando fazer.

1. **Backup do banco.** Feche o PDV e use Configurações → Cópia de Segurança;
   guarde também uma cópia de `%APPDATA%\GestorComercial_V2\gestor_comercial.db`
   (ou da pasta do modo portátil) fora do computador.
2. **Instalar o `.exe` novo.** No primeiro boot ele roda sozinho a migration
   `b8c4e1a92d05` (remove o desconto da comanda do banco). Não há volta: por isso
   o backup do passo 1.
3. **Primeiro login com o Vitor presente.** O PDV obriga trocar as 3 senhas de
   fábrica e definir o CPF do dono. Enquanto a senha Master for a de fábrica,
   quem logar primeiro define o CPF e a Master: tem que ser o Vitor ou o dono.
4. **Avisar os garçons** da nova senha de cancelamento.
5. **Firewall do Windows**, só na rede privada, portas 8000 a 8010: ver a seção
   "Liberar o celular e o totem no firewall do Windows" acima.
6. **Publicar as regras do Firestore.** Console Firebase → Firestore Database →
   Regras → apagar o conteúdo, colar o arquivo **inteiro** `docs/nuvem/firestore.rules`
   → Publicar. (Detalhes em `docs/nuvem/configurar-firebase.md`.)
7. **Instalar o APK novo (1.1.0, EAS Build `46f982b7-28c1-40f0-944b-d6f7dcdc821f`;
   baixar em https://expo.dev/accounts/vitor0703/projects/projeto-turing-atendente/builds/46f982b7-28c1-40f0-944b-d6f7dcdc821f)** no celular do garçom e no tablet do totem. É
   obrigatório: o esquema `gestorcomercial://` (`scheme` em `mobile/app.json`) é
   nativo e o APK antigo (`411c3980-…`) não o tem; o QR
   novo não abre nele.
   Instale também no **celular do dono**: o app do dono é o mesmo aplicativo, e
   desde a Fase D ele só lê o que o PDV publica pronto (Dia, Semana e Mês, previsão
   e tendências); o APK antigo ainda faria as contas por conta própria.
8. **Parear de novo pelo QR** (Configurações → Atendimento pelo Celular), em cada
   aparelho.
9. **Cada garçom escolhe o próprio nome** na tela "Quem está atendendo".
10. **Avisar o dono que o histórico chega aos poucos.** O `.exe` novo reenvia os
    dias para a nuvem, 10 por ciclo (cerca de 2 minutos). Com um ano de histórico,
    as semanas e os meses antigos levam por volta de **1 hora** para aparecer no
    app do dono; até lá a tela diz "Sem dados neste período" (nunca zero). O dia
    de hoje aparece no primeiro ciclo.

### O que mudou desde o último APK e o último `.exe`

Fonte: `git log --oneline 667c1c6..HEAD` (72 commits) e
`docs/auditoria/relatorios-agy/`.

- **Exige APK novo:** `scheme: "gestorcomercial"` (nativo); pareamento pelo QR lido
  na câmera (`pareamento.ts`, `PareamentoTela.tsx`); tela "Quem está atendendo"
  (`QuemSouTela.tsx`); painel dos pedidos do totem (`PainelDoTotem.tsx`);
  pagamento de pedido do totem; remoção da tela legada Pessoas e de código órfão
  do app do dono; lockfile do npm atualizado (correções de segurança só de build).
  Nenhuma dependência direta do `package.json` mudou.
- **Exige `.exe` novo:** migration `b8c4e1a92d05` (remove o desconto);
  troca obrigatória das 3 senhas de fábrica + CPF do dono; limite de tentativas e
  bloqueio por aparelho na senha de cancelamento; limites de tamanho nas entradas
  da API; rotas novas do atendente/totem (lista de funcionários com cargo,
  pedidos do totem aguardando pagamento, atendente em todo pedido, pareamento por
  QR) e IP da placa privada no QR; nome do garçom no cupom; faixa
  de portas 8000-8010; pisos `pyasn1>=0.6.5` e `opentelemetry-api>=1.45.2`
  (CVEs) no `pyproject.toml`.
- **Exige publicar as regras:** `docs/nuvem/firestore.rules` mudou desde 667c1c6.

---

## Refazer do zero na máquina do pai

Feche o programa e apague (ou renomeie) `%APPDATA%\GestorComercial_V2\`. Na
próxima abertura ele nasce de novo da semente embutida. **Isso descarta as
vendas daquela pasta** — faça uma cópia antes (Configurações → Cópia de
Segurança). No modo portátil, é trocar a pasta inteira por uma `App_Pendrive`
nova — com o mesmo cuidado de guardar a antiga antes.

---

## Trocar o ícone

```
.venv\Scripts\python.exe packaging\gerar_icone.py caminho\do\novo.png
```

Converte para `resources\icons\app_icon.ico` (16 a 256 px, cantos brancos
viram transparentes) e guarda a arte em `packaging\app_icon_fonte.png`.

---

## Peças, para quem for mexer

| Arquivo | Papel |
|---|---|
| `packaging/gerar_exe.py` | fluxo completo: ícone → testes → build → prova de fumaça → `App_Pendrive` → prova do modo portátil |
| `tools/limpar_vendas.py` | apaga as vendas de teste de um banco e mantém o cadastro (regras em `repository/limpeza_de_vendas.py`) |
| `packaging/app.spec` | PyInstaller: prepara a semente, empacota, poda o Qt que o app não usa |
| `packaging/preparar_semente.py` | gera `build/semente/` (roda sozinho para conferir o cardápio sem gerar o `.exe`) |
| `src/gestor_comercial/repository/preparo_da_semente.py` | regras do que entra e do que é recusado na semente |
| `src/gestor_comercial/core/banco_semente.py` | a cópia da semente no primeiro boot |
| `src/gestor_comercial/core/caminhos.py` | onde o programa lê recursos e grava dados, em dev, no `.exe` e no modo portátil |

Para depurar um `.exe` que não abre: troque `console=False` por `console=True`
em `packaging/app.spec`, gere de novo e rode pelo terminal. Volte para
`console=False` antes do build de distribuição.
