#!/usr/bin/env python3
"""Confere qual foto está em qual produto e exporta as fotos com o NOME DO PRODUTO.

O vínculo que vale é o gravado no banco (`produtos.imagem_path` → arquivo na pasta de
miniaturas), e não o nome: o nome que aparece no cardápio nem sempre é o do produto, mas a
foto escolhida para ele é sempre a mesma. Este script:

1. lê o banco em modo SOMENTE LEITURA (nada dele muda);
2. imprime o relatório: produto → arquivo, foto repetida em mais de um produto, produto
   sem foto, arquivo que não existe mais e arquivo de foto que nenhum produto usa;
3. copia cada foto para `<destino>/<Nome_do_produto>.jpg` (mesma regra de nome que o espelho
   publica no campo `arquivo`) e grava `manifesto.json` com id, nome, categoria e arquivo.

    python tools/exportar_fotos_cardapio.py                     # banco de trabalho
    python tools/exportar_fotos_cardapio.py --pasta ~/.gestor_comercial_teste
"""

from __future__ import annotations

import argparse
import json
import shutil
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from gestor_comercial.nuvem.cardapio import nome_do_arquivo  # noqa: E402


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--pasta", type=Path, default=Path.home() / ".gestor_comercial")
    p.add_argument("--destino", type=Path, default=Path(__file__).resolve().parent.parent / "fotos cardapio")
    p.add_argument("--so-relatorio", action="store_true", help="não copia nada")
    a = p.parse_args()

    banco = sqlite3.connect(f"file:{a.pasta / 'gestor_comercial.db'}?mode=ro", uri=True)
    produtos = banco.execute(
        "select p.id, p.nome, c.nome, p.imagem_path, p.ativo from produtos p "
        "join categorias c on c.id = p.categoria_id where p.arquivado = 0 order by c.nome, p.nome"
    ).fetchall()
    banco.close()

    thumbs = a.pasta / "uploads" / "thumbnails"
    usos: dict[str, list[str]] = defaultdict(list)
    sem_foto, ausentes, exportaveis = [], [], []
    for pid, nome, categoria, imagem, ativo in produtos:
        if not imagem:
            sem_foto.append((nome, categoria, ativo))
            continue
        usos[imagem].append(nome)
        if not (thumbs / imagem).is_file():
            ausentes.append((nome, imagem))
            continue
        exportaveis.append((pid, nome, categoria, imagem))

    print(f"{len(produtos)} produtos | {len(exportaveis)} com foto | {len(sem_foto)} sem foto | {len(ausentes)} com arquivo ausente\n")
    repetidas = {i: n for i, n in usos.items() if len(n) > 1}
    if repetidas:
        print("MESMA FOTO EM MAIS DE UM PRODUTO (confira se é de propósito):")
        for imagem, nomes in repetidas.items():
            print(f"  {imagem[:8]}…  ->  {' | '.join(nomes)}")
        print()
    if ausentes:
        print("ARQUIVO AUSENTE NA PASTA:", *[f"  {n} ({i})" for n, i in ausentes], sep="\n")
        print()
    if sem_foto:
        print("SEM FOTO:", *[f"  {n} ({c}){'' if at else ' [inativo]'}" for n, c, at in sem_foto], sep="\n")
        print()
    em_uso = set(usos)
    orfas = sorted(f.name for f in thumbs.glob("*") if f.is_file() and f.name not in em_uso)
    if orfas:
        print(f"{len(orfas)} arquivo(s) na pasta que nenhum produto usa (não são exportados).\n")

    if a.so_relatorio:
        return 0
    a.destino.mkdir(parents=True, exist_ok=True)
    usados: set[str] = set()
    manifesto = []
    for pid, nome, categoria, imagem in exportaveis:
        arquivo = nome_do_arquivo(nome, pid, usados)
        shutil.copy2(thumbs / imagem, a.destino / arquivo)
        manifesto.append({"produto_id": pid, "nome": nome, "categoria": categoria, "arquivo": arquivo, "origem": imagem})
    (a.destino / "manifesto.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exportadas {len(manifesto)} fotos para {a.destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
