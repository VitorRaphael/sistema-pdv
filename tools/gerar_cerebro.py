"""Gera o "Cérebro do Turing": um mapa navegável (vault Obsidian) do próprio código.

Lê `src/gestor_comercial` e `tests/` com `ast` — nada é inventado: cada nota,
campo, relação e dependência vem do código ou de `docs/nucleo-pdv/arquitetura.md`.
Rode quando a estrutura mudar; ele apaga e recria a pasta `cerebro/`.

    python tools/gerar_cerebro.py
"""
from __future__ import annotations

import ast
import json
import re
import shutil
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SRC = RAIZ / "src" / "gestor_comercial"
TESTES = RAIZ / "tests"
DOC_ARQ = RAIZ / "docs" / "nucleo-pdv" / "arquitetura.md"
SAIDA = RAIZ / "cerebro"
PACOTE = "gestor_comercial"

PARTE_PROJETO = "00 Projeto Turing"
PARTE_PDV = "10 PDV (Núcleo)"
PARTE_ATENDENTE = "20 App do Atendente"
PARTE_NUVEM = "30 Nuvem (Firebase)"
PARTE_DONO = "40 App do Dono"

# camada -> (pasta no vault, título da nota da camada, cor RGB do grafo, resumo)
CAMADAS = {
    "domain": (f"{PARTE_PDV}/Domínio", "Camada Domínio", 0x4C8DF6,
               "As entidades SQLAlchemy: o reflexo 1:1 do Diagrama de Classes. Descrevem **o que existe** "
               "(mesa, comanda, pagamento...) e como se relacionam. Sem regra de negócio e sem query."),
    "repository": (f"{PARTE_PDV}/Repositórios", "Camada Repositório", 0x9B6BDF,
                   "O único lugar que abre `Session`, faz `query()` e `commit()`. Os services nunca tocam "
                   "SQLAlchemy diretamente — pedem ao repositório."),
    "services": (f"{PARTE_PDV}/Serviços", "Camada Serviços", 0x2FB67C,
                 "As **regras de negócio**: troco, cancelamento, fechamento de caixa, cascata de PIN. "
                 "É o equivalente aos `@Service` do Gestor Comercial em Java."),
    "ui": (f"{PARTE_PDV}/Interface", "Camada Interface", 0xF2A23A,
           "Só PySide6. Toda tela chama um *service*, nunca um repositório nem SQL direto."),
    "hardware": (f"{PARTE_PDV}/Hardware", "Camada Hardware", 0xE0584F,
                 "Isola o `python-escpos`. Trocar de impressora ou de protocolo afeta só esta camada."),
    "nuvem": (f"{PARTE_NUVEM}/Espelho (Python)", "Camada Nuvem", 0x2BB3C0,
              "O espelho com o Firebase (V2 Fase 3): fila do que já fechou e ainda não subiu. "
              "A venda nunca depende dela."),
    "api": (f"{PARTE_PDV}/API", "Camada API", 0xD9549F,
            "O servidor HTTP da rede local que o app do celular do garçom usa (contrato v1)."),
    "core": (f"{PARTE_PDV}/Núcleo", "Camada Núcleo (core)", 0x8A93A3,
             "Infraestrutura transversal: onde ficam os dados, caixa-preta anti-crash e a semente do banco."),
}
CAMADAS["atendente"] = (PARTE_ATENDENTE, "App do Atendente", 0xFFB454,
                        "O app do garçom (React Native + Expo): lança o pedido na mesa pelo Wi-Fi, falando com o PDV.")
CAMADAS["dono"] = (PARTE_DONO, "App do Dono", 0xB9F27C,
                   "O app do dono: Firebase Auth + leitura do espelho na nuvem; na loja, vira mais um atendente.")
ORDEM_PY = ["ui", "services", "domain", "repository", "hardware", "nuvem", "api", "core"]
ORDEM_CAMADAS = ORDEM_PY + ["atendente", "dono"]
PASTA_REGRAS = f"{PARTE_PDV}/Regras de Negócio"
PASTA_FLUXOS = f"{PARTE_PDV}/Fluxos"
PASTA_CAMADAS = f"{PARTE_PDV}/Camadas"
PASTA_ERROS = f"{PARTE_PDV}/Erros"
HUB = "Cérebro do Turing"          # a raiz: o Projeto Turing inteiro
PDV_HUB = "PDV (Núcleo)"           # uma das partes
ATENDENTE_HUB = "App do Atendente"
NUVEM_HUB = "Nuvem (Firebase)"
DONO_HUB = "App do Dono"



# Curadoria: o que cada seção de arquitetura.md envolve no código (o texto nem sempre cita os nomes).
ENVOLVE = {
    "3.1": ["Usuario", "PerfilUsuario", "LojaConfig", "auth_service", "login_view", "NaoAutorizadoError", "AcessoNegadoError"],
    "3.2": ["Categoria", "Subcategoria", "Produto", "cardapio_service", "cardapio_view", "categoria_repository", "produto_repository"],
    "3.3": ["ComboItem", "Produto", "cardapio_service", "composicao_combo_dialog"],
    "3.4": ["Mesa", "StatusMesa", "mesas_view", "mesa_repository"],
    "3.5": ["Comanda", "StatusComanda", "comanda_service", "comanda_repository", "mesa_detalhe_view"],
    "3.6": ["ItemComanda", "Produto", "comanda_service", "item_comanda_repository", "adicionar_item_dialog", "cancelamento_dialog"],
    "3.7": ["Pagamento", "FormaPagamento", "pagamento_service", "pagamento_repository", "pagamento_view"],
    "3.8": ["QuitacaoConsumo", "Funcionario", "pagamento_service", "gestao_consumo_view", "ConsumoSessaoAssinatura"],
    "3.9": ["Caixa", "StatusCaixa", "caixa_service", "caixa_repository", "caixa_view", "fechamento_caixa_dialog", "abertura_caixa_dialog"],
    "3.9.1": ["Caixa", "caixa_service", "historico_caixa_view"],
    "3.10": ["MovimentoCaixa", "TipoMovimento", "caixa_service", "movimentacao_caixa_dialog"],
    "3.11": ["Funcionario", "CargoFuncionario", "funcionario_service", "funcionarios_view", "funcionario_dialog"],
    "3.12": ["Impressora", "TipoConexaoImpressora", "ItemFilaImpressao", "impressao_service", "impressora_escpos", "formatador_cupom", "recibo_formatter", "impressoras_view", "impressora_dialog"],
    "3.13": ["LojaConfig", "loja_config_service", "auth_service", "PerfilUsuario", "pin_pad_dialog", "configuracoes_view"],
}

# ---------------------------------------------------------------- leitura
class Simbolo:
    def __init__(self, nome, tipo, doc, linha, metodos=None, bases=None):
        self.nome, self.tipo, self.doc, self.linha = nome, tipo, doc, linha
        self.metodos = metodos or []
        self.bases = bases or []


class Modulo:
    def __init__(self, caminho: Path):
        self.caminho = caminho
        self.rel = caminho.relative_to(SRC).as_posix()
        partes = self.rel[:-3].split("/")
        self.camada = partes[0] if len(partes) > 1 else "ui"  # main.py cai em "ui"? ver abaixo
        if len(partes) == 1:
            self.camada = "core"
        self.stem = partes[-1]
        self.dotted = PACOTE + "." + ".".join(partes)
        self.texto = caminho.read_text(encoding="utf-8")
        self.linhas = self.texto.count("\n") + 1
        self.arvore = ast.parse(self.texto)
        self.doc = ast.get_docstring(self.arvore) or ""
        self.simbolos: list[Simbolo] = []
        self.imports: list[tuple[str, list[str]]] = []
        self.titulo = self.stem
        self.pasta = ""
        self._ler()

    def _ler(self):
        for no in self.arvore.body:
            if isinstance(no, ast.ClassDef):
                metodos = []
                for m in no.body:
                    if isinstance(m, (ast.FunctionDef, ast.AsyncFunctionDef)) and not m.name.startswith("_"):
                        args = [a.arg for a in m.args.args if a.arg not in ("self", "cls")]
                        metodos.append((m.name, args, (ast.get_docstring(m) or "").split("\n\n")[0].replace("\n", " ")))
                bases = [ast.unparse(b) for b in no.bases]
                s = Simbolo(no.name, "classe", ast.get_docstring(no) or "", no.lineno, metodos, bases)
                s.no = no
                self.simbolos.append(s)
            elif isinstance(no, (ast.FunctionDef, ast.AsyncFunctionDef)) and not no.name.startswith("_"):
                args = [a.arg for a in no.args.args]
                s = Simbolo(no.name, "funcao", ast.get_docstring(no) or "", no.lineno, [(no.name, args, "")])
                self.simbolos.append(s)
        for no in ast.walk(self.arvore):
            if isinstance(no, ast.ImportFrom) and no.module and no.module.startswith(PACOTE):
                self.imports.append((no.module, [a.name for a in no.names]))
            elif isinstance(no, ast.Import):
                for a in no.names:
                    if a.name.startswith(PACOTE):
                        self.imports.append((a.name, []))


def carregar_modulos() -> list[Modulo]:
    mods = []
    for p in sorted(SRC.rglob("*.py")):
        if "__pycache__" in p.parts or p.name == "__init__.py":
            continue
        mods.append(Modulo(p))
    return mods


def ehenum(s: Simbolo) -> bool:
    return any("Enum" in b for b in s.bases)


def eentidade(m: Modulo, s: Simbolo) -> bool:
    return m.camada == "domain" and s.tipo == "classe" and not ehenum(s) and "Base" in s.bases


# ---------------------------------------------------------------- app mobile (TypeScript)
MOBILE = RAIZ / "mobile"


class ModuloTS:
    """Um arquivo do app React Native. Lido com regex: não há parser de TS na stdlib."""

    def __init__(self, caminho: Path):
        self.caminho = caminho
        self.rel = caminho.relative_to(MOBILE).as_posix()
        self.titulo = caminho.name
        self.texto = caminho.read_text(encoding="utf-8")
        self.linhas = self.texto.count("\n") + 1
        self.camada = "dono" if ("/dono/" in "/" + self.rel or caminho.name.startswith("Dono")) else "atendente"
        self.compartilhado = caminho.name in ("App.tsx", "papel.ts", "EntradaTela.tsx")
        self.pasta = CAMADAS[self.camada][0]
        self.sub = "Telas" if "telas/" in self.rel else ("Lógica" if self.rel.startswith("src/") else "Raiz")
        if self.compartilhado:
            self.pasta = CAMADAS["atendente"][0]
        m = re.match(r"\s*/\*\*(.*?)\*/", self.texto, re.S)
        self.doc = self._limpa(m.group(1)) if m else ""
        self.exports = []
        linhas = self.texto.split("\n")
        for i, ln in enumerate(linhas):
            mt = re.match(r"export (?:default )?(?:async )?(function|const|type|interface|class|enum) (\w+)", ln)
            if mt:
                com = ""
                j = i - 1
                if j >= 0 and linhas[j].strip().endswith("*/"):
                    k = j
                    while k >= 0 and "/**" not in linhas[k]:
                        k -= 1
                    com = self._limpa("\n".join(linhas[k:j + 1]).replace("/**", "").replace("*/", ""))
                self.exports.append((mt.group(2), mt.group(1), i + 1, com.split("\n\n")[0].replace("\n", " ")))
        self.imports = []
        self.imports_rel = re.findall(r"from '(\.[^']*)'", self.texto)

    @staticmethod
    def _limpa(t):
        return "\n".join(re.sub(r"^\s*\* ?", "", ln) for ln in t.strip("\n").split("\n")).strip()


def carregar_mobile() -> list[ModuloTS]:
    mods = []
    for p in sorted(list(MOBILE.glob("App.tsx")) + list((MOBILE / "src").rglob("*.ts*"))):
        if "__tests__" in p.parts or "node_modules" in p.parts:
            continue
        mods.append(ModuloTS(p))
    return mods


# Curadoria: o que cada peça do app fala, no PDV ou na nuvem (e por quê).
PONTES = {
    "contrato.ts": [("schemas", "o espelho em TypeScript do que o PDV manda e aceita"),
                    ("rotas", "as quatro rotas do contrato v1"), ("erros", "o corpo de erro `{erro, mensagem, codigo}`")],
    "nucleo.ts": [("rotas", "chama as rotas do servidor local"), ("servidor", "o servidor HTTP que atende o celular")],
    "pareamento.ts": [("pareamento_service", "o token que o PDV gera e o QR carrega"),
                      ("configuracoes_view", "a tela do PDV que mostra o QR")],
    "dono/nuvem.ts": [("documentos", "o formato dos documentos que o espelho grava"),
                      ("firestore", "o cliente que escreve no mesmo Firestore que o dono lê")],
}

# Curadoria: o que cada fase da V2 tocou.
FASES = {
    "1": ("V2 Fase 1 - Servidor da rede local", ["servidor", "rotas", "schemas", "contexto", "erros", "pareamento_service", "configuracoes_view"]),
    "2": ("V2 Fase 2 - App do Atendente", ["nucleo.ts", "contrato.ts", "pareamento.ts", "App.tsx", "SalaoTela.tsx", "PedidoTela.tsx", "avisos", "ponte_do_servidor"]),
    "3": ("V2 Fase 3 - Espelho da Nuvem", ["ItemFilaNuvem", "TipoDeEnvio", "coletor", "documentos", "worker", "cliente", "firestore", "credenciais", "ligacao"]),
    "4": ("V2 Fase 4 - App do Dono", ["EntradaTela.tsx", "papel.ts", "FluxoDoDono.tsx", "configuracao.ts", "firebase.ts", "sessao.ts", "nuvem.ts", "DonoLoginTela.tsx", "DonoCasca.tsx", "VisaoGeralTela.tsx", "CaixaTela.tsx", "VendasTela.tsx", "ProdutosTela.tsx", "MaisTela.tsx", "tema.ts"]),
}


# ---------------------------------------------------------------- utilitários
def limpa(t: str) -> str:
    return re.sub(r"\s+", " ", t).strip()


def primeiro_paragrafo(doc: str) -> str:
    return limpa(doc.split("\n\n")[0]) if doc else ""


def esc_tabela(t: str) -> str:
    return t.replace("|", "\\|").replace("\n", " ")


def seguro(titulo: str) -> str:
    return re.sub(r'[\\/:*?"<>|#^\[\]]', "-", titulo)


# ---------------------------------------------------------------- construção
def main():
    mods = carregar_modulos()

    # títulos únicos para módulos
    contagem = defaultdict(int)
    for m in mods:
        contagem[m.stem] += 1
    for m in mods:
        m.titulo = m.stem if contagem[m.stem] == 1 else f"{m.camada}.{m.stem}"
        m.pasta = CAMADAS[m.camada][0]
        if m.camada == "ui":
            sub = m.rel.split("/")[1] if m.rel.count("/") >= 2 else "raiz"
            m.sub = {"views": "Telas", "widgets": "Componentes", "theme": "Tema", "raiz": "Estrutura"}.get(sub, sub)
        else:
            m.sub = ""

    # notas por entidade/enum/erro (domínio vira uma nota por classe)
    notas: dict[str, dict] = {}   # titulo -> dados
    simbolo_para_ancora: dict[str, str] = {}  # nome do símbolo -> [[titulo#nome|nome]]
    simbolo_para_titulo: dict[str, str] = {}
    modulo_por_dotted = {m.dotted: m for m in mods}

    for m in mods:
        if m.camada == "domain":
            for s in m.simbolos:
                if s.tipo != "classe":
                    continue
                tipo = "enum" if ehenum(s) else ("entidade" if eentidade(m, s) else "dominio")
                notas[s.nome] = dict(titulo=s.nome, modulo=m, simbolo=s, tipo=tipo, pasta=m.pasta)
                simbolo_para_titulo[s.nome] = s.nome
        elif m.stem == "exceptions" and m.camada == "services":
            for s in m.simbolos:
                if s.tipo == "classe":
                    notas[s.nome] = dict(titulo=s.nome, modulo=m, simbolo=s, tipo="erro", pasta=PASTA_ERROS)
                    simbolo_para_titulo[s.nome] = s.nome
        if not (m.camada == "domain" or (m.stem == "exceptions" and m.camada == "services")):
            tipo = {"services": "servico", "repository": "repositorio", "ui": "componente" if m.sub == "Componentes" else "tela",
                    "hardware": "hardware", "nuvem": "nuvem", "api": "api", "core": "core"}[m.camada]
            if m.camada == "ui" and m.sub in ("Estrutura", "Tema"):
                tipo = "interface"
            pasta = m.pasta + (f"/{m.sub}" if m.sub else "")
            notas[m.titulo] = dict(titulo=m.titulo, modulo=m, simbolo=None, tipo=tipo, pasta=pasta)
            for s in m.simbolos:
                if s.tipo == "classe":
                    simbolo_para_titulo.setdefault(s.nome, m.titulo)
                    simbolo_para_ancora.setdefault(s.nome, f"[[{m.titulo}#{s.nome}|{s.nome}]]")
                else:
                    simbolo_para_titulo.setdefault(s.nome, m.titulo)
                    simbolo_para_ancora.setdefault(s.nome, f"[[{m.titulo}|{s.nome}]]")
    for nome, n in notas.items():
        if n["tipo"] in ("entidade", "enum", "erro", "dominio"):
            simbolo_para_ancora[nome] = f"[[{nome}]]"

    # app mobile: notas por arquivo
    mobile = carregar_mobile()
    ts_por_rel = {m.rel: m for m in mobile}
    for m in mobile:
        sub = m.sub if not m.compartilhado else "Compartilhado"
        notas[m.titulo] = dict(titulo=m.titulo, modulo=m, simbolo=None, tipo="app",
                               pasta=f"{m.pasta}/{sub}")
        simbolo_para_titulo[m.titulo] = m.titulo
        simbolo_para_ancora[m.titulo] = f"[[{m.titulo}]]"

    # dependências (módulo -> títulos de notas)
    def destinos(m: Modulo) -> set[str]:
        alvo = set()
        for dotted, nomes in m.imports:
            achou = False
            for nome in nomes:
                if nome in simbolo_para_titulo:
                    alvo.add(simbolo_para_titulo[nome]); achou = True
            if not achou:
                mod = modulo_por_dotted.get(dotted)
                if mod and mod is not m:
                    alvo.add(mod.titulo if not mod.camada == "domain" else None)
        alvo.discard(None)
        return alvo

    # cada nota -> conjunto de títulos de que depende
    depende: dict[str, set[str]] = defaultdict(set)
    for n in notas.values():
        m = n["modulo"]
        if n["tipo"] in ("entidade", "enum", "erro", "dominio"):
            # só o que esta classe referencia: bases + anotações
            s = n["simbolo"]
            refs = set()
            for b in s.bases:
                refs.add(b)
            for sub in ast.walk(s.no):
                if isinstance(sub, ast.Constant) and isinstance(sub.value, str):
                    for tok in re.findall(r"[A-Z][A-Za-z0-9_]+", sub.value):
                        refs.add(tok)
                if isinstance(sub, ast.Name):
                    refs.add(sub.id)
            for r in refs:
                if r in notas and r != s.nome and notas[r]["tipo"] in ("entidade", "enum", "erro", "dominio"):
                    depende[n["titulo"]].add(r)
        else:
            depende[n["titulo"]] |= destinos(m)
        depende[n["titulo"]].discard(n["titulo"])

    for m in mobile:
        base = Path(m.rel).parent
        for imp in m.imports_rel:
            alvo = (MOBILE / m.rel).parent / imp
            for cand in (alvo.with_suffix(".ts"), alvo.with_suffix(".tsx"), alvo / "index.ts"):
                c = ts_por_rel.get(cand.resolve().relative_to(MOBILE.resolve()).as_posix()) if cand.exists() else None
                if c and c is not m:
                    depende[m.titulo].add(c.titulo)
        chave = m.rel[4:] if m.rel.startswith("src/") else m.rel
        for alvo, _ in PONTES.get(chave, []) + PONTES.get(m.titulo, []):
            if alvo in notas:
                depende[m.titulo].add(alvo)
            else:
                print(f"  aviso: PONTES cita '{alvo}' que não existe")

    usado_por: dict[str, set[str]] = defaultdict(set)
    for a, bs in depende.items():
        for b in bs:
            usado_por[b].add(a)

    # entidade: relações vindas do código dos domínios
    def info_entidade(n):
        s = n["simbolo"]
        campos, relacoes = [], []
        linhas = n["modulo"].texto.split("\n")
        for no in s.no.body:
            if isinstance(no, ast.Assign) and any(getattr(t, "id", "") == "__tablename__" for t in no.targets):
                n["tabela"] = ast.literal_eval(no.value)
            if not isinstance(no, ast.AnnAssign) or not isinstance(no.target, ast.Name):
                continue
            nome = no.target.id
            anot = ast.unparse(no.annotation)
            val = ast.unparse(no.value) if no.value else ""
            # comentários logo acima
            com, i = [], no.lineno - 2
            while i >= 0 and linhas[i].strip().startswith("#"):
                com.insert(0, linhas[i].strip().lstrip("#").strip()); i -= 1
            com = limpa(" ".join(com))
            if len(com) > 140:
                com = com[:137].rstrip() + "…"
            if val.startswith("relationship("):
                alvos = [t for t in re.findall(r"[A-Z][A-Za-z0-9_]+", anot) if t in notas and t not in ("Mapped",)]
                muitos = "list[" in anot
                relacoes.append((nome, alvos[0] if alvos else anot, muitos, com))
            else:
                tipo_py = re.sub(r"^Mapped\[(.*)\]$", r"\1", anot)
                fk = re.search(r'ForeignKey\("([a-z_]+)\.', val)
                extra = []
                if "primary_key=True" in val: extra.append("chave primária")
                if "nullable=False" in val: extra.append("obrigatório")
                if "unique=True" in val: extra.append("único")
                if isinstance(no.value, ast.Call):
                    for kw in no.value.keywords:
                        if kw.arg == "default":
                            extra.append(f"padrão `{ast.unparse(kw.value)}`")
                campos.append((nome, tipo_py, fk.group(1) if fk else None, extra, com))
        n["campos"], n["relacoes"] = campos, relacoes

    tabela_para_entidade = {}
    for n in notas.values():
        if n["tipo"] == "entidade":
            info_entidade(n)
            if "tabela" in n:
                tabela_para_entidade[n["tabela"]] = n["titulo"]

    # testes -> módulos
    testes_de: dict[str, list[str]] = defaultdict(list)
    for t in sorted(TESTES.rglob("test_*.py")):
        try:
            arv = ast.parse(t.read_text(encoding="utf-8"))
        except SyntaxError:
            continue
        alvos = set()
        for no in ast.walk(arv):
            if isinstance(no, ast.ImportFrom) and no.module and no.module.startswith(PACOTE):
                mod = modulo_por_dotted.get(no.module)
                if mod:
                    alvos.add(mod.titulo)
                for a in no.names:
                    if a.name in simbolo_para_titulo:
                        alvos.add(simbolo_para_titulo[a.name])
        for a in alvos:
            testes_de[a].append(t.relative_to(RAIZ).as_posix())

    for t in sorted((MOBILE / "src" / "__tests__").glob("*.test.ts")):
        txt = t.read_text(encoding="utf-8")
        for imp in re.findall(r"from '(\.\.?/[^']*)'", txt):
            nome = Path(imp).name
            for cand in (nome + ".ts", nome + ".tsx"):
                if cand in notas:
                    testes_de[cand].append(t.relative_to(RAIZ).as_posix())

    # ---------------------------------------------------- regras de negócio
    regras = []  # (titulo, texto)
    if DOC_ARQ.exists():
        txt = DOC_ARQ.read_text(encoding="utf-8")
        partes = re.split(r"^(#{3,4}) (3\.\d+(?:\.\d+)?) (.+)$", txt, flags=re.M)
        # partes: [pre, hashes, num, titulo, corpo, hashes, ...]
        for i in range(1, len(partes), 4):
            num, tit, corpo = partes[i + 1], partes[i + 2].strip(), partes[i + 3]
            corpo = re.split(r"^#{2,3} (?!3\.)", corpo, flags=re.M)[0] if partes[i] == "###" else corpo
            if partes[i] == "###":
                corpo = re.split(r"^#### ", corpo, flags=re.M)[0]
            titulo_nota = seguro(f"Regra {num} - {tit}")
            regras.append((num, titulo_nota, tit, corpo.strip()))

    def linkar(texto: str, citados: set[str]) -> str:
        def troca(mt):
            tok = mt.group(1)
            base = re.split(r"[.(]", tok)[0]
            if base in simbolo_para_titulo and re.fullmatch(r"[A-Z][A-Za-z0-9_]+", base):
                citados.add(simbolo_para_titulo[base])
                return simbolo_para_ancora[base].replace("|" + base + "]]", "|`" + tok + "`]]")
            return mt.group(0)
        texto = re.sub(r"`([A-Za-z_][A-Za-z0-9_.]*(?:\([^`]*\))?)`", troca, texto)
        # menções em texto corrido (1ª ocorrência de cada entidade/enum/erro)
        nomes = sorted((t for t, n in notas.items() if n["tipo"] in ("entidade", "enum", "erro")), key=len, reverse=True)
        feitos = set()
        pedacos = re.split(r"(`[^`]*`|\[\[.*?\]\]|<[^>]*>|\]\([^)]*\))", texto)
        for i, ped in enumerate(pedacos):
            if i % 2:
                continue
            for nome in nomes:
                if nome in feitos:
                    continue
                novo, k = re.subn(rf"(?<![\w\[|]){nome}(?![\w\]])", f"[[{nome}]]", ped, count=1)
                if k:
                    ped = novo; feitos.add(nome); citados.add(nome)
            pedacos[i] = ped
        return "".join(pedacos)

    regra_cita: dict[str, set[str]] = {}
    regra_texto: dict[str, str] = {}
    for num, tn, tit, corpo in regras:
        citados: set[str] = set()
        regra_texto[tn] = linkar(corpo, citados)
        for ev in ENVOLVE.get(num, []):
            if ev in notas:
                citados.add(ev)
            else:
                print(f"  aviso: ENVOLVE[{num}] cita '{ev}' que não existe")
        regra_cita[tn] = citados
    regras_de: dict[str, list[str]] = defaultdict(list)
    for tn, cit in regra_cita.items():
        for c in cit:
            regras_de[c].append(tn)

    # ---------------------------------------------------- escrita
    if SAIDA.exists():
        shutil.rmtree(SAIDA)
    SAIDA.mkdir()

    def escrever(pasta: str, titulo: str, front: dict, corpo: str):
        d = SAIDA / pasta
        d.mkdir(parents=True, exist_ok=True)
        fm = ["---"]
        for k, v in front.items():
            if isinstance(v, list):
                fm.append(f"{k}:")
                fm += [f"  - {x}" for x in v]
            else:
                fm.append(f"{k}: {v}")
        fm.append("---")
        (d / f"{seguro(titulo)}.md").write_text("\n".join(fm) + "\n\n" + corpo.strip() + "\n", encoding="utf-8")

    def L(titulo: str) -> str:
        return f"[[{titulo}]]"

    def lista_links(titulos, vazio="—"):
        ts = sorted(set(titulos), key=str.lower)
        return ", ".join(L(t) for t in ts) if ts else vazio

    def agrupar_por_camada(titulos):
        grupos = defaultdict(list)
        for t in titulos:
            m = notas[t]["modulo"]
            grupos[m.camada].append(t)
        linhas = []
        for c in ORDEM_CAMADAS:
            if c in grupos:
                linhas.append(f"- **{CAMADAS[c][1].replace('Camada ', '')}:** {lista_links(grupos[c])}")
        return "\n".join(linhas) if linhas else "- —"

    def secao_regras(titulo):
        rs = regras_de.get(titulo)
        if not rs:
            return ""
        return "\n## Regras de negócio que citam isto\n" + "\n".join(f"- [[{r}]]" for r in sorted(rs)) + "\n"

    def secao_testes(titulo):
        ts = testes_de.get(titulo)
        if not ts:
            return ""
        return "\n## Testes que exercitam isto\n" + "\n".join(f"- `{t}`" for t in sorted(set(ts))) + "\n"

    # --- notas de módulos
    for t, n in notas.items():
        m, tipo = n["modulo"], n["tipo"]
        if tipo == "app":
            continue
        camada_t = CAMADAS[m.camada][1]
        fonte = f"src/gestor_comercial/{m.rel}"
        front = dict(tipo=tipo, camada=m.camada, fonte=fonte, tags=[f"turing/{m.camada}", f"turing/{tipo}"])
        if tipo in ("entidade", "enum", "erro", "dominio"):
            s = n["simbolo"]
            front["linha"] = s.linha
            corpo = [f"# {t}", "", f"> Camada: [[{camada_t}]] · Fonte: `{fonte}:{s.linha}`", ""]
            if s.doc:
                corpo += [s.doc.strip(), ""]
            if tipo == "enum":
                corpo += ["## Valores", ""]
                for no in s.no.body:
                    if isinstance(no, ast.Assign) and isinstance(no.targets[0], ast.Name):
                        corpo.append(f"- `{no.targets[0].id}` = `{ast.unparse(no.value)}`")
                corpo += ["", "## Quem usa", agrupar_por_camada(usado_por.get(t, ()))]
            elif tipo == "entidade":
                corpo += [f"Tabela no banco: `{n.get('tabela', '?')}`", "", "## O que guarda", "",
                          "| Campo | Tipo | Observações |", "|---|---|---|"]
                for nome, tipo_py, fk, extra, com in n["campos"]:
                    obs = list(extra)
                    if fk:
                        alvo = tabela_para_entidade.get(fk)
                        obs.insert(0, f"aponta para {L(alvo) if alvo else '`' + fk + '`'}")
                    if com:
                        obs.append(com)
                    corpo.append(f"| `{nome}` | `{esc_tabela(tipo_py)}` | {esc_tabela('; '.join(obs))} |")
                corpo += ["", "## Relacionamentos", ""]
                if n["relacoes"]:
                    for nome, alvo, muitos, com in n["relacoes"]:
                        card = "muitos" if muitos else "um"
                        alvo_l = L(alvo) if alvo in notas else f"`{alvo}`"
                        corpo.append(f"- `{nome}` → {card} {alvo_l}" + (f" — {com}" if com else ""))
                else:
                    corpo.append("- —")
                usa = defaultdict(set)
                for u in usado_por.get(t, ()):
                    usa[notas[u]["modulo"].camada].add(u)
                for c in ("repository", "services", "ui", "nuvem", "api"):
                    pass
                corpo += ["", "## Quem usa esta entidade"]
                corpo.append(agrupar_por_camada([u for u in usado_por.get(t, ()) if notas[u]["modulo"].camada not in ("domain",)]))
                outros = [u for u in usado_por.get(t, ()) if notas[u]["modulo"].camada == "domain"]
                corpo += ["", "## Outras entidades que se ligam a ela", lista_links(outros)]
            elif tipo == "erro":
                corpo += ["## Herda de", lista_links([b for b in s.bases if b in notas]) or "`Exception`", "",
                          "## Onde é lançado ou tratado", agrupar_por_camada(usado_por.get(t, ()))]
            corpo.append(secao_regras(t))
            corpo.append(secao_testes(t))
            escrever(n["pasta"], t, front, "\n".join(corpo))
            continue

        # módulo normal
        front["linhas"] = m.linhas
        resumo = primeiro_paragrafo(m.doc) or next((primeiro_paragrafo(s.doc) for s in m.simbolos if s.doc), "")
        corpo = [f"# {t}", "", f"> Camada: [[{camada_t}]] · Fonte: `{fonte}` · {m.linhas} linhas", ""]
        if m.doc:
            corpo += [m.doc.strip(), ""]
        elif resumo:
            corpo += [resumo, ""]
        else:
            corpo += ["*Sem docstring no módulo — a descrição está nas classes e funções abaixo.*", ""]
        classes = [s for s in m.simbolos if s.tipo == "classe"]
        funcoes = [s for s in m.simbolos if s.tipo == "funcao"]
        if classes:
            corpo.append("## Classes")
            for s in classes:
                corpo += ["", f"### {s.nome}", ""]
                if s.bases:
                    bases = [L(b) if b in notas else f"`{b}`" for b in s.bases]
                    corpo.append(f"Herda de: {', '.join(bases)}  ")
                corpo.append(f"Fonte: `{fonte}:{s.linha}`")
                if s.doc:
                    corpo += ["", s.doc.strip()]
                if s.metodos:
                    corpo += ["", "| Método | Parâmetros | O que faz |", "|---|---|---|"]
                    for nome, args, doc in s.metodos[:30]:
                        corpo.append(f"| `{nome}` | {esc_tabela(', '.join(args)) or '—'} | {esc_tabela(doc[:220]) or '—'} |")
                    if len(s.metodos) > 30:
                        corpo.append(f"| … | | +{len(s.metodos) - 30} métodos (ver o código) |")
        if funcoes:
            corpo += ["", "## Funções"]
            for s in funcoes:
                corpo.append(f"- `{s.nome}({', '.join(s.metodos[0][1])})`" + (f" — {primeiro_paragrafo(s.doc)}" if s.doc else ""))
        corpo += ["", "## Depende de", agrupar_por_camada(depende.get(t, ())),
                  "", "## É usado por", agrupar_por_camada(usado_por.get(t, ()))]
        corpo.append(secao_regras(t))
        corpo.append(secao_testes(t))
        escrever(n["pasta"], t, front, "\n".join(corpo))

    # --- regras
    for num, tn, tit, corpo in regras:
        cit = sorted(regra_cita[tn], key=str.lower)
        extra = "\n\n## Onde isto vive no código\n" + "\n".join(
            f"- {L(c)} *({CAMADAS[notas[c]['modulo'].camada][1].replace('Camada ', '')})*" for c in cit) if cit else ""
        escrever(PASTA_REGRAS, tn, dict(tipo="regra", secao=num, fonte="docs/nucleo-pdv/arquitetura.md",
                                         tags=["turing/regra"]),
                 f"# {num} — {tit}\n\n> Regra de negócio do Núcleo · fonte: `docs/nucleo-pdv/arquitetura.md` §{num} · "
                 f"voltar ao [[{PDV_HUB}]]\n\n{regra_texto[tn]}{extra}")

    # --- camadas
    cont = defaultdict(int)
    dep_camadas = defaultdict(lambda: defaultdict(int))
    for n in notas.values():
        cont[n["modulo"].camada] += 1
        for d in depende.get(n["titulo"], ()):
            dc = notas[d]["modulo"].camada
            if dc != n["modulo"].camada:
                dep_camadas[n["modulo"].camada][dc] += 1
    for c, (pasta, titulo, cor, resumo) in CAMADAS.items():
        if c in ("atendente", "dono"):
            continue
        itens = [n for n in notas.values() if n["modulo"].camada == c]
        corpo = [f"# {titulo}", "", f"> voltar ao [[{PDV_HUB if c != 'nuvem' else NUVEM_HUB}]]", "", resumo, "",
                 f"**{len(itens)} notas · {sum({id(n['modulo']): n['modulo'].linhas for n in itens}.values())} linhas de código.**",
                 "", "## Regra de dependência (medida no código, não no papel)", ""]
        if dep_camadas[c]:
            corpo.append("Esta camada importa de:")
            for d, k in sorted(dep_camadas[c].items(), key=lambda x: -x[1]):
                corpo.append(f"- [[{CAMADAS[d][1]}]] — {k} ligações")
        else:
            corpo.append("Não importa de nenhuma outra camada.")
        quem = [o for o in ORDEM_CAMADAS if o != c and c in dep_camadas[o]]
        corpo += ["", "É importada por: " + (", ".join(f"[[{CAMADAS[o][1]}]]" for o in quem) or "—"), "",
                  "## O que tem aqui", ""]
        if c == "ui":
            for sub in ("Telas", "Componentes", "Tema", "Estrutura"):
                its = sorted((n for n in itens if n["modulo"].sub == sub), key=lambda n: n["titulo"].lower())
                if its:
                    corpo += [f"### {sub}", ""] + [f"- {L(n['titulo'])} — {primeiro_paragrafo(n['modulo'].doc)[:140]}" for n in its] + [""]
        else:
            for tipo_n in ("entidade", "enum", "erro", "dominio", None):
                its = sorted((n for n in itens if (tipo_n is None and n["tipo"] not in ("entidade", "enum", "erro", "dominio"))
                              or n["tipo"] == tipo_n), key=lambda n: n["titulo"].lower())
                if its:
                    rotulo = {"entidade": "Entidades", "enum": "Enums", "erro": "Erros", "dominio": "Outras classes", None: "Módulos"}[tipo_n]
                    corpo += [f"### {rotulo}", ""]
                    for n in its:
                        desc = primeiro_paragrafo(n["modulo"].doc if n["simbolo"] is None else n["simbolo"].doc)[:140]
                        corpo.append(f"- {L(n['titulo'])}" + (f" — {desc}" if desc else ""))
                    corpo.append("")
        escrever(PASTA_CAMADAS, titulo, dict(tipo="camada", camada=c, tags=["turing/camada"]), "\n".join(corpo))

    # --- mapa de entidades (relações)
    ents = sorted((n for n in notas.values() if n["tipo"] == "entidade"), key=lambda n: n["titulo"])
    arestas = []
    for n in ents:
        for nome, alvo, muitos, _ in n["relacoes"]:
            if alvo in notas:
                arestas.append((n["titulo"], alvo, muitos))
    vistos = set()
    mer = ["```mermaid", "erDiagram"]
    for a, b, muitos in arestas:
        chave = tuple(sorted((a, b)))
        if chave in vistos:
            continue
        vistos.add(chave)
        mer.append(f"    {a} ||--o{{ {b} : relaciona")
    mer.append("```")
    escrever(PASTA_CAMADAS, "Mapa das Entidades",
             dict(tipo="mapa", tags=["turing/mapa"]),
             f"# Mapa das Entidades\n\n> voltar ao [[{PDV_HUB}]] · [[Camada Domínio]]\n\n"
             "Todas as entidades do banco e como se ligam (extraído dos `relationship()` do código).\n\n"
             + "\n".join(mer) + "\n\n## Lista\n" + "\n".join(f"- {L(n['titulo'])} → {lista_links([r[1] for r in n['relacoes'] if r[1] in notas])}" for n in ents))

    # --- fluxos (texto curado; os nomes entre {{ }} viram links reais)
    FLUXOS = {
        "Fluxo da Venda": (
            "Da mesa livre ao caixa fechado. É o caminho principal do PDV.",
            """1. O operador abre o terminal na {{LoginView}} com a **Senha de Login** (nível 1 da cascata — ver [[Fluxo de PIN e Permissões]]).
2. Na {{MesasView}} ele escolhe uma {{Mesa}}. O {{ComandaService}} abre uma {{Comanda}} (ou reaproveita a que já está `ABERTA`; balcão não tem mesa).
3. Cada item é lançado como {{ItemComanda}} com o **preço congelado** no momento — mudar o preço do {{Produto}} depois não altera vendas passadas. A {{Mesa}} passa a `OCUPADA` no primeiro item.
4. Os itens novos vão para a produção: ver [[Fluxo de Impressão]].
5. A conta é conferida (`EM_CONFERENCIA`: pré-conta emitida, itens travados — {{StatusComanda}}).
6. O {{PagamentoService}} recebe um ou vários {{Pagamento}} (formas em {{FormaPagamento}}), calcula troco só em dinheiro e **fecha a comanda sozinho ao quitar 100%**. `CONSUMO_INTERNO` vira dívida de um {{Funcionario}}.
7. Tudo o que entrou na gaveta soma no {{Caixa}} do dia — ver [[Fluxo do Caixa]].

Erros previstos neste caminho nascem como {{RegraDeNegocioError}} (a operação viola uma regra) ou {{RecursoNaoEncontradoError}}.
Regras detalhadas: [[Regra 3.4 - Mesas]], [[Regra 3.5 - Comandas]], [[Regra 3.6 - Itens de Comanda]], [[Regra 3.7 - Pagamentos]]."""),
        "Fluxo de Impressão": (
            "Como um pedido vira papel na cozinha — e por que uma impressora quebrada nunca derruba a venda.",
            """1. O {{ImpressaoService}} pega só os itens **não cancelados e ainda não impressos** (`impresso_em` vazio) da {{Comanda}}.
2. Agrupa por `item.produto.categoria.impressora`: a {{Categoria}} é o **único eixo** de roteamento ({{Subcategoria}} é só organização de catálogo e nunca abre fila).
3. Item cuja categoria não tem {{Impressora}} ativa cai na **impressora padrão**; sem padrão, vira aviso na tela e os outros grupos imprimem normalmente.
4. O [[impressora_escpos]] (camada [[Camada Hardware]]) é a fronteira com o `python-escpos`; o texto do cupom vem do [[formatador_cupom]] e [[recibo_formatter]].
5. O carimbo `impresso_em` só é gravado nos grupos que **imprimiram com sucesso**; grupo que falhou sai de novo no próximo clique.
6. Falha de impressora vira `ResultadoImpressao(sucesso=False)` com mensagem ao operador — nunca derruba a venda. O cupom que não saiu fica na {{ItemFilaImpressao}} para reimpressão.

Regra completa: [[Regra 3.12 - Impressoras e Roteamento]]."""),
        "Fluxo de PIN e Permissões": (
            "A cascata de 3 níveis de senha e como ela se combina com o perfil do usuário.",
            """- **Nível 1 — Senha de Login:** destrava o terminal, mapa de mesas, abertura de comandas.
- **Nível 2 — Senha Operacional (Caixa):** tela de Caixa, gaveta, autorizar cancelamento/estorno.
- **Nível 3 — Senha Master (Dono):** Central de Loja, relatórios financeiros, precificação, equipe, configurações.
- O nível acima autentica onde o abaixo é pedido.

Os três segredos moram na {{LojaConfig}} (hash + salt, nunca texto puro) e são geridos pelo {{LojaConfigService}}; o {{AuthService}} valida o PIN digitado e mantém a sessão em memória.

O **perfil** ({{PerfilUsuario}}: ADMIN / GERENTE / OPERADOR_CAIXA) decide **quem** pode fazer um cadastro; o **PIN da loja** decide se a **ação** está liberada. As duas coisas são ortogonais.

Quem escolhe o operador no login é o dropdown (`login_como`); o {{Usuario}} só guarda nome, perfil e ativo. Falhas: {{NaoAutorizadoError}} (PIN errado) e {{AcessoNegadoError}} (PIN certo, perfil sem permissão).

Regras: [[Regra 3.1 - Autenticação e Sessão]], [[Regra 3.13 - Senhas e Acesso — cascata de 3 níveis de PIN]]."""),
        "Fluxo do Caixa": (
            "O turno de caixa: abrir, movimentar a gaveta, conferir e fechar.",
            """1. **Abertura** ({{CaixaService}}): valor inicial; bloqueia se já houver {{Caixa}} `ABERTO`; grava quem declarou o fundo de troco.
2. **Durante o turno:** {{MovimentoCaixa}} de sangria, reforço e despesa. Consumo interno **nunca** desconta da gaveta (é dívida, não dinheiro).
3. **Fechamento:** bloqueia se houver comanda `ABERTA` com item lançado. Saldo esperado = abertura + reforços − sangrias − despesas + dinheiro recebido.
4. O número do fechamento no dia (`numero_sequencial_dia`) conta pelo dia civil de `fechado_em` e é gravado uma vez, imutável.
5. O comprovante sai pela impressora ([[Fluxo de Impressão]]) e pelo `comprovante_fechamento`; o histórico fica na tela {{HistoricoCaixaView}}.
6. O que fechou entra na fila de espelho com a nuvem ([[Fluxo do Espelho com a Nuvem]]).

Regras: [[Regra 3.9 - Caixa]], [[Regra 3.9.1 - Sequência diária de fechamentos e Histórico]], [[Regra 3.10 - Movimentos de Caixa]]."""),
        "Fluxo do Espelho com a Nuvem": (
            "V2 Fase 3: o que já terminou no caixa sobe para o Firebase, sem nunca atrapalhar a venda.",
            """1. O `coletor` varre o que terminou no caixa e ainda não tem linha na {{ItemFilaNuvem}}.
2. O `documentos` converte a entidade do Núcleo em documento do Firestore (o "retrato" que sobe).
3. O `worker` é a thread que espelha; o `firestore` é o cliente real (REST, sem SDK do Google) por trás da interface do `cliente`.
4. A `ligacao` é a única linha que o `main.py` precisa saber sobre a nuvem; as `credenciais` ficam **fora do repositório**.
5. Se a nuvem estiver desligada ou fora do ar, a venda segue normalmente — a fila só acumula.

Veja a [[Camada Nuvem]] para os módulos."""),
    }
    for nome, (resumo, corpo) in FLUXOS.items():
        def sub(mt):
            s = mt.group(1)
            if s in simbolo_para_ancora:
                return simbolo_para_ancora[s]
            print(f"  aviso: fluxo '{nome}' cita '{s}' que não existe")
            return f"`{s}`"
        texto = re.sub(r"\{\{(\w+)\}\}", sub, corpo)
        escrever(PASTA_FLUXOS, nome, dict(tipo="fluxo", tags=["turing/fluxo"]),
                 f"# {nome}\n\n> {resumo} · voltar ao [[{PDV_HUB}]]\n\n{texto}")

    # --- app mobile: uma nota por arquivo
    for m in mobile:
        t = m.titulo
        n = notas[t]
        parte = ATENDENTE_HUB if m.camada == "atendente" else DONO_HUB
        corpo = [f"# {t}", "",
                 f"> Parte: [[{parte}]]" + (f" (compartilhado com [[{DONO_HUB}]])" if m.compartilhado else "")
                 + f" · Fonte: `mobile/{m.rel}` · {m.linhas} linhas", ""]
        corpo += [m.doc, ""] if m.doc else ["*Sem comentário de cabeçalho.*", ""]
        if m.exports:
            corpo += ["## O que exporta", "", "| Nome | Tipo | Linha | Para quê |", "|---|---|---|---|"]
            for nome, tipo_e, linha, com in m.exports:
                corpo.append(f"| `{nome}` | {tipo_e} | {linha} | {esc_tabela(com[:200]) or '—'} |")
            corpo.append("")
        chave = m.rel[4:] if m.rel.startswith("src/") else m.rel
        pontes = PONTES.get(chave, [])
        if pontes:
            corpo += ["## Fala com o PDV / a nuvem", ""] + [f"- {L(a)} — {why}" for a, why in pontes] + [""]
        corpo += ["## Depende de", agrupar_por_camada(depende.get(t, ())), "",
                  "## É usado por", agrupar_por_camada(usado_por.get(t, ()))]
        corpo.append(secao_testes(t))
        escrever(n["pasta"], t, dict(tipo="app", camada=m.camada, fonte=f"mobile/{m.rel}", linhas=m.linhas,
                                     tags=[f"turing/{m.camada}", "turing/app"]), "\n".join(corpo))

    # --- fases (V1 e V2), com os trechos do diário copiados sem alteração
    v2 = (RAIZ / "docs" / "V2.md").read_text(encoding="utf-8") if (RAIZ / "docs" / "V2.md").exists() else ""
    projeto_md = (RAIZ / "Projeto Turing.md").read_text(encoding="utf-8") if (RAIZ / "Projeto Turing.md").exists() else ""

    def trecho(texto: str, titulo: str) -> str:
        m_ = re.search(rf"^### {re.escape(titulo)}.*?\n(.*?)(?=^#{{2,3}} |\Z)", texto, re.S | re.M)
        return m_.group(1).strip() if m_ else ""

    def linha_tabela(texto: str, chave: str):
        m_ = re.search(rf"^\| \*\*{re.escape(chave)}\*\* \|(.*)\|\s*$", texto, re.M)
        return [c.strip() for c in m_.group(1).split("|")] if m_ else []

    fase_titulos = {}
    for num, (tit_fase, envolve) in FASES.items():
        fase_titulos[num] = tit_fase
        secs = re.findall(rf"^## (Fase {num}\b.*?)\n(.*?)(?=^## |\Z)", v2, re.S | re.M)
        row = linha_tabela(v2, num)
        corpo = [f"# {tit_fase}", "", f"> Parte do [[{HUB}]] · diário completo: [[docs/V2]]", ""]
        if row:
            corpo += [f"**O quê:** {row[0]}", f"**Situação:** {row[1]}", ""]
        for cab, texto in secs:
            corpo += [f"## {cab}", ""]
            for sub_t in ("O que existe agora", "O que falta antes da máquina do pai"):
                tr = trecho("### x\n" + texto, sub_t) if False else trecho(texto if texto.startswith("###") else "### x\n" + texto, sub_t)
                if tr:
                    corpo += [f"### {sub_t}", "", tr, ""]
        ok = [e for e in envolve if e in notas]
        for e in envolve:
            if e not in notas:
                print(f"  aviso: fase {num} cita '{e}' que não existe")
        corpo += ["## Onde isto vive no código", ""] + [f"- {L(e)} *({CAMADAS[notas[e]['modulo'].camada][1].replace('Camada ', '')})*" for e in sorted(ok, key=str.lower)]
        escrever(PARTE_PROJETO, tit_fase, dict(tipo="fase", fase=num, tags=["turing/fase"]), "\n".join(corpo))
    escrever(PARTE_PROJETO, "V1 - O PDV", dict(tipo="fase", fase="1", tags=["turing/fase"]),
             f"# V1 - O PDV\n\n> Parte do [[{HUB}]]\n\nO Núcleo desktop offline, inteiro: o que hoje é a parte [[{PDV_HUB}]]. "
             "Declarada completa em 2026-09-24 e em produção na máquina do pai. O diário dela é "
             "[[docs/nucleo-pdv/REMASTERIZACAO-V1]] (as 8 fases da remasterização e cada pedido do Vitor desde então); "
             "as decisões de arquitetura estão em [[docs/nucleo-pdv/arquitetura]].\n")
    escrever(PARTE_PROJETO, "A regra que não cai", dict(tipo="principio", tags=["turing/principio"]),
             f"# A regra que não cai\n\n> Parte do [[{HUB}]]\n\n**O caixa nunca depende da internet.**\n\n"
             "É o requisito que deu origem ao projeto e sobrevive à V2 inteira: o [[" + ATENDENTE_HUB + "]] fala com o "
             f"[[{PDV_HUB}]] pela rede local, não pela nuvem, e o espelho da [[{NUVEM_HUB}]] é de mão única — pode ficar dias "
             "sem conexão sem travar uma venda. A nuvem não é a fonte da verdade (o SQLite do food truck é), não recebe rascunho "
             "e não escreve de volta.\n\nFonte: `Projeto Turing.md` e [[docs/nuvem/README]].\n")

    # --- hubs das partes
    def desc_modulos(its, limite=130):
        out = []
        for n_ in sorted(its, key=lambda n_: n_["titulo"].lower()):
            m_ = n_["modulo"]
            resumo_ = primeiro_paragrafo(m_.doc)[:limite]
            out.append(f"- {L(n_['titulo'])}" + (f" — {resumo_}" if resumo_ else ""))
        return out

    def linha_parte(chave):
        r_ = linha_tabela(projeto_md, chave)
        # a tabela da V2 (docs/V2.md) é a mais recente: ela manda na situação das fases
        fase_ = {"App do Atendente": "2", "Nuvem": "3", "App do Dono": "4"}.get(chave)
        if r_ and fase_:
            v_ = linha_tabela(v2, fase_)
            if v_:
                r_ = [r_[0], r_[1], f"V2 Fase {fase_}: {v_[1]}"]
        return r_

    # PDV
    pares = []
    for c in ORDEM_PY:
        for d, k in dep_camadas[c].items():
            if d in ORDEM_PY:
                pares.append((c, d, k))
    mer = ["```mermaid", "flowchart TD"]
    for c in ORDEM_PY:
        mer.append(f'    {c}["{CAMADAS[c][1].replace("Camada ", "")} ({cont[c]})"]')
    for c, d, k in pares:
        mer.append(f"    {c} -->|{k}| {d}")
    mer.append("```")
    py_notas = sum(cont[c] for c in ORDEM_PY)
    r = linha_parte("Núcleo")
    corpo = [f"# {PDV_HUB}", "", f"> Parte do [[{HUB}]]", "",
             "O PDV é **uma das partes** do Projeto Turing — o programa que o food truck usa no balcão, offline, em Python "
             "(PySide6 + SQLAlchemy + SQLite) — mais o servidor HTTP da rede local que o app do atendente consome.", ""]
    if r:
        corpo += [f"**Situação:** {r[2]}", ""]
    corpo += [f"**{py_notas} peças de código · {len(regras)} regras de negócio · {len(FLUXOS)} fluxos.**", "",
              "## Como ler (de cima para baixo)", "",
              "1. **O que o sistema faz** → as [[#Regras de negócio]] e os [[#Fluxos]].",
              "2. **Do que ele é feito** → o [[Mapa das Entidades]] e as camadas abaixo.",
              "3. **Como as peças conversam** → abra qualquer nota: *Depende de* / *É usado por*.",
              "4. **Onde está no código** → todo `fonte:` aponta arquivo e linha.", "",
              "## Arquitetura em camadas (setas = quantas ligações existem de verdade)", ""] + mer + [
              "", "A regra desejada é `ui → services → repository → domain`, com `hardware`, `nuvem` e `api` nas bordas. "
              "As setas mostram o que o código **realmente** faz.", "", "## Camadas", ""]
    for c in ORDEM_PY:
        corpo.append(f"- [[{CAMADAS[c][1]}]] — {cont[c]} notas")
    corpo += ["- [[Mapa das Entidades]]", "", "## Fluxos", ""]
    corpo += [f"- [[{f}]] — {FLUXOS[f][0]}" for f in FLUXOS]
    corpo += ["", "## Regras de negócio", ""]
    corpo += [f"- [[{tn}]]" for _, tn, _, _ in regras]
    corpo += ["", "## Erros previstos", "",
              lista_links([n["titulo"] for n in notas.values() if n["tipo"] == "erro"]), "",
              "## Fora deste mapa", "",
              "- `docs/nucleo-pdv/REMASTERIZACAO-V1.md` — diário das 8 fases da V1.",
              "- [[docs/nucleo-pdv/arquitetura]] — a fonte das regras acima."]
    escrever(PARTE_PDV, PDV_HUB, dict(tipo="hub", tags=["turing/hub"]), "\n".join(corpo))

    # Atendente
    r = linha_parte("App do Atendente")
    its = [n for n in notas.values() if n["tipo"] == "app" and n["modulo"].camada == "atendente"]
    corpo = [f"# {ATENDENTE_HUB}", "", f"> Parte do [[{HUB}]]", "",
             "O garçom lança o pedido na mesa, pelo Wi-Fi da loja, falando com o [[" + PDV_HUB + "]] — não com a nuvem. "
             "React Native + Expo, código em `mobile/`.", ""]
    if r:
        corpo += [f"**Situação:** {r[2]}", ""]
    corpo += ["**Fluxo:** parear (QR do PDV) → salão → mesa → enviar pedido → salão.", "",
              "## Como ele conversa com o PDV", "",
              "- O contrato HTTP v1 é [[docs/mobile/contrato-da-api]]; o PDV o implementa em [[rotas]] / [[schemas]] / [[servidor]] "
              "e o app o espelha em [[contrato.ts]].",
              "- Pareamento: o PDV gera o token ([[pareamento_service]]), mostra o QR em [[configuracoes_view]] e o app lê em [[pareamento.ts]].",
              "- Caminho de volta: o pedido lançado no celular aparece na tela do PDV ([[avisos]], [[ponte_do_servidor]]).", "",
              "## Telas e lógica", ""] + desc_modulos(its) + ["",
              "## Fases em que nasceu", "", "- [[V2 Fase 1 - Servidor da rede local]]", "- [[V2 Fase 2 - App do Atendente]]",
              "", "## Documentação", "", "- [[docs/mobile/contrato-da-api]]", "- `mobile/README.md` e `mobile/AGENTS.md`"]
    escrever(PARTE_ATENDENTE, ATENDENTE_HUB, dict(tipo="hub", tags=["turing/hub"]), "\n".join(corpo))

    # Nuvem
    r = linha_parte("Nuvem")
    readme = (RAIZ / "docs" / "nuvem" / "README.md").read_text(encoding="utf-8") if (RAIZ / "docs" / "nuvem" / "README.md").exists() else ""
    e_ = re.search(r"^## O que a nuvem é\n(.*?)(?=^## )", readme, re.S | re.M)
    ne_ = re.search(r"^## O que a nuvem não é\n(.*?)(?=^## |\Z)", readme, re.S | re.M)
    its = [n for n in notas.values() if n["modulo"].camada == "nuvem"]
    corpo = [f"# {NUVEM_HUB}", "", f"> Parte do [[{HUB}]]", "",
             "A digitalização, na nuvem, de tudo o que o PDV conclui: vendas fechadas, turnos encerrados e movimentos de caixa "
             "sobem para o Firebase Firestore; o dono lê de qualquer lugar.", ""]
    if r:
        corpo += [f"**Situação:** {r[2]}", ""]
    corpo += ["## O que a nuvem é (do `docs/nuvem/README.md`)", "", (e_.group(1).strip() if e_ else ""), "",
              "## O que a nuvem não é (do `docs/nuvem/README.md`)", "", (ne_.group(1).strip() if ne_ else ""), "",
              "## O espelho no código (lado do PDV)", "", f"Camada [[Camada Nuvem]]:", ""] + desc_modulos(its)
    corpo += ["", f"- Fila durável: {L('ItemFilaNuvem')} e {L('TipoDeEnvio')} (domínio do PDV).",
              "- O lado do dono lê o espelho em [[nuvem.ts]].", "",
              "## Fases em que nasceu", "", "- [[V2 Fase 3 - Espelho da Nuvem]]", "- [[V2 Fase 4 - App do Dono]] (leitura)", "",
              "## Documentação", "", "- [[docs/nuvem/README]]", "- [[docs/nuvem/configurar-firebase]]"]
    escrever(PARTE_NUVEM, NUVEM_HUB, dict(tipo="hub", tags=["turing/hub"]), "\n".join(corpo))

    # Dono
    r = linha_parte("App do Dono")
    its = [n for n in notas.values() if n["tipo"] == "app" and n["modulo"].camada == "dono"]
    corpo = [f"# {DONO_HUB}", "", f"> Parte do [[{HUB}]]", "",
             "O dono acompanha o negócio de qualquer lugar: Firebase Auth para entrar, leitura do espelho na [[" + NUVEM_HUB + "]] para ver "
             "o que o PDV concluiu. Na loja, vira mais um atendente (chaveia para a API local). É o mesmo aplicativo do "
             f"[[{ATENDENTE_HUB}]], com dois papéis.", ""]
    if r:
        corpo += [f"**Situação:** {r[2]}", ""]
    corpo += ["O app **só lê** a nuvem; quem escreve é o espelho do PDV.", "",
              "## Peças", ""] + desc_modulos(its) + [
              "", "## Compartilhado com o atendente", "", "- [[EntradaTela.tsx]] — a porta de entrada: Atendente ou Dono",
              "- [[papel.ts]] — lembra o papel escolhido no aparelho", "- [[App.tsx]] — a raiz do app", "",
              "## Fases", "", "- [[V2 Fase 4 - App do Dono]]", "",
              "## Documentação", "", "- [[docs/nuvem/configurar-firebase]] — o que fazer no console do Google"]
    escrever(PARTE_DONO, DONO_HUB, dict(tipo="hub", tags=["turing/hub"]), "\n".join(corpo))

    # Raiz
    total = len(notas)
    linhas_partes = []
    for chave, hub_, onde in (("Núcleo", PDV_HUB, "`src/gestor_comercial/`"), ("App do Atendente", ATENDENTE_HUB, "`mobile/`"),
                              ("Nuvem", NUVEM_HUB, "`src/gestor_comercial/nuvem/`"), ("App do Dono", DONO_HUB, "`mobile/`")):
        r_ = linha_parte(chave)
        linhas_partes.append(f"| [[{hub_}]] | {r_[0] if r_ else ''} | {onde} | {r_[2] if r_ else ''} |")
    corpo = [f"# {HUB}", "",
             "O **Projeto Turing** é o ecossistema de gestão do food truck. O PDV que já existe e funciona é **uma das partes** dele — "
             "a V2 consolida o que há e acrescenta o app do atendente e do dono e a digitalização, na nuvem (Firebase), de tudo o que "
             "vem do PDV.", "",
             "Este mapa é gerado do código e das docs por `tools/gerar_cerebro.py` — as ligações são `imports` e citações reais.", "",
             f"**{total} peças · {len(regras)} regras de negócio · {len(FLUXOS)} fluxos · 5 fases.**", "",
             "## O sistema inteiro", "", "```mermaid", "flowchart LR",
             '    A["App do Atendente<br/>(garçom, React Native)"] -->|"HTTP, rede local"| P["PDV (Núcleo)<br/>Python + SQLite, offline"]',
             '    P -->|"espelho de mão única<br/>só o que já concluiu"| N[("Nuvem<br/>Firebase Firestore")]',
             '    N -->|"leitura"| D["App do Dono<br/>(Firebase Auth)"]',
             '    D -.->|"na loja vira atendente<br/>(API local)"| P',
             "```", "", "O caixa nunca depende da internet — ver [[A regra que não cai]].", "",
             "## As partes", "", "| Parte | O que é | Onde vive | Situação |", "|---|---|---|---|"] + linhas_partes + [
             "", "## Linha de evolução", "",
             "- [[V1 - O PDV]]", "- [[V2 Fase 1 - Servidor da rede local]]", "- [[V2 Fase 2 - App do Atendente]]",
             "- [[V2 Fase 3 - Espelho da Nuvem]]", "- [[V2 Fase 4 - App do Dono]]", "",
             "## Fora deste mapa", "",
             "- [[Projeto Turing]] — visão do projeto, a linha do tempo e o mapa da documentação.",
             "- [[docs/V2]] e [[docs/nucleo-pdv/REMASTERIZACAO-V1]] — os diários de bordo."]
    escrever(".", HUB, dict(tipo="hub", tags=["turing/hub"]), "\n".join(corpo))
    # --- verificação de links
    existentes = {p.stem for p in SAIDA.rglob("*.md")} | {p.stem for p in RAIZ.rglob("*.md") if ".venv" not in p.parts and "node_modules" not in p.parts}
    quebrados = defaultdict(set)
    for p in SAIDA.rglob("*.md"):
        for alvo in re.findall(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]", p.read_text(encoding="utf-8")):
            if alvo not in existentes and not (RAIZ / f"{alvo}.md").exists():
                quebrados[alvo].add(p.stem)
    ligacoes = sum(len(re.findall(r"\[\[", p.read_text(encoding="utf-8"))) for p in SAIDA.rglob("*.md"))
    print(f"notas: {len(list(SAIDA.rglob('*.md')))} · links: {ligacoes} · links quebrados: {len(quebrados)}")
    for alvo, onde in sorted(quebrados.items())[:15]:
        print(f"  [[{alvo}]] em {sorted(onde)[:3]}")

    # --- cores do grafo (config local do Obsidian; a pasta .obsidian não é versionada)
    cfg_path = RAIZ / ".obsidian" / "graph.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    grupos = [{"query": f'path:"cerebro/{CAMADAS[c][0]}"', "color": {"a": 1, "rgb": CAMADAS[c][2]}} for c in ORDEM_CAMADAS]
    grupos += [
        {"query": f'path:"cerebro/{PARTE_PROJETO}"', "color": {"a": 1, "rgb": 0xFFFFFF}},
        {"query": f'path:"cerebro/{PASTA_REGRAS}"', "color": {"a": 1, "rgb": 0xE5C07B}},
        {"query": f'path:"cerebro/{PASTA_FLUXOS}"', "color": {"a": 1, "rgb": 0xFF7AB6}},
        {"query": f'path:"cerebro/{PASTA_ERROS}"', "color": {"a": 1, "rgb": 0xFF4D4D}},
        {"query": f'path:"cerebro/{PASTA_CAMADAS}"', "color": {"a": 1, "rgb": 0xFFFFFF}},
    ]
    cfg.update({"search": "path:cerebro", "colorGroups": grupos, "showTags": False, "showOrphans": False,
                "showArrow": True, "nodeSizeMultiplier": 1.3, "textFadeMultiplier": -0.5, "linkDistance": 180,
                "repelStrength": 14, "centerStrength": 0.4})
    cfg_path.parent.mkdir(exist_ok=True)
    cfg_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
