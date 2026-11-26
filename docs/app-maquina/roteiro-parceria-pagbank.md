# Roteiro da parceria com a PagBank (fase M0, 2026-11-26)

> Parte do [[docs/app-maquina/README|App Máquina]]. Tarefas do **Vitor**: sem a parceria
> não existe terminal DEBUG, e sem ele o app não roda numa máquina de verdade.
> Fontes em [[docs/app-maquina/pesquisa-pagbank-2026-11-26]].

## Passo a passo

1. **Preencher o formulário de parceria**: <https://pagbank.com.br/para-seu-negocio/parcerias>
   (área de automação comercial). Escolher a opção de **parceiro desenvolvedor / app para
   SmartPOS**. O retorno prometido é de 2 a 5 dias úteis.
2. **Na conversa com o comercial**: apresentar o Turing, pedir o **terminal DEBUG (Sunmi P2)**
   e enviar as perguntas abaixo **por escrito** (e-mail), para ficar registrado.
3. **Quando o terminal chegar**: ele vem ativado no sandbox (código 403938, se pedir). Ligar a
   depuração USB e conferir `adb devices`. Avisar o Claude para a fase M3.
4. **Homologação** (fase M4): APK release assinado (V1+V2), vídeo demonstrativo e guia do
   usuário, por chamado "Homologação de App". SLA de 7 dias úteis.
5. **Produção** (fase M5): abrir chamado de vinculação com o número de série da Smart 2 da
   loja (`PB3S…`, completo na etiqueta) para o nosso *Reseller*. SLA de 24 h úteis.

## Como apresentar o projeto (texto base para o formulário)

> Sou desenvolvedor do **Projeto Turing**, sistema de gestão (PDV) para food service, em
> produção num food truck. O sistema já tem PDV desktop offline, app de atendente e totem de
> autoatendimento em tablet. Queremos integrar a **Moderninha Smart 2** via
> PlugPagServiceWrapper para que o garçom e o cliente (autoatendimento) **paguem na própria
> maquininha**, com o valor vindo do PDV, sem digitação. Solicitamos credenciamento como
> parceiro de desenvolvimento SmartPOS e um terminal DEBUG (Sunmi P2).

## Perguntas para a PagBank (enviar por escrito)

1. **Elegibilidade**: um desenvolvedor independente (pessoa física ou MEI) com um cliente em
   produção pode ser parceiro? Há custo pelo terminal DEBUG, caução, mensalidade ou divisão de receita?
2. **Tecnologia**: um app em **React Native** (sem WebView, código nativo compilado) é aceito
   na homologação, ou precisa ser Kotlin/Java?
3. **`targetSdkVersion`**: o guia de boas práticas pede 23, mas a demo SmartCoffee usa 34.
   Qual vale para o P2 em Android 11?
4. **Rede local**: o app fala com um servidor na **rede local da loja** (o PDV), sem internet.
   É aceito HTTPS com certificado autoassinado e *pinning* pela impressão digital? E HTTP puro
   restrito a IPs privados, com `network_security_config`?
5. **Câmera e QR**: para parear com o PDV, o app lê um QR. Sem Play Services e sem o SDK da
   Sunmi, uma biblioteca como ZXing é aceita? O P2 tem câmera traseira utilizável?
6. **Máquina já comprada**: a Smart 2 do nosso cliente (comprada na PagBank, número de série
   na etiqueta) pode ser vinculada ao nosso Reseller? Ela continua com o app PagBank normal e a
   mesma conta do lojista?
7. **Modo quiosque**: para o autoatendimento, há como fixar o app na tela (o cliente não sai
   para o launcher)? Existe permissão ou configuração da PagBank para isso?
8. **Pix no terminal**: com `TYPE_PIX`, o QR aparece na tela da máquina e a confirmação volta
   no `doPayment`? Há tempo limite?
9. **Impressão própria**: qual a largura em pixels para `printFromFile` no P2 (a doc cita 1155 px)?
10. **Reconciliação**: `getLastApprovedTransaction` e `voidPayment` funcionam no sandbox?
    Existe consulta por `userReference`?

## O que fazer enquanto a PagBank não responde

- **M1 (Núcleo)**: rotas `/cobrancas` e o campo `pagamento` no totem, com testes. O HTTPS fica
  para depois da resposta da pergunta 4.
- **M2 (app)**: esqueleto do App Máquina com `MaquininhaSimulada`, num emulador Android 11
  (imagem API 30), contra o Núcleo de teste (`~/.gestor_comercial_teste/`).
- **Modo B do tablet** (independente da parceria): Pix dinâmico pela API Orders da PagBank,
  que tem sandbox aberto. É uma forma de cobrar ao vivo **antes** de a máquina estar liberada.

## Registro das respostas

| Data | Pergunta | Resposta | Quem respondeu |
|---|---|---|---|
| — | — | — | — |
