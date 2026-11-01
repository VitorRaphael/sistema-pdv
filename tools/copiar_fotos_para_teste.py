#!/usr/bin/env python3
"""Leva as fotos do cardápio de TRABALHO para o ambiente de TESTE, casando pelo nome do produto.

O banco de trabalho (`~/.gestor_comercial`) é só LIDO (aberto em modo somente leitura) e as
fotos são COPIADAS; nada dele muda. No banco de teste, cada produto de mesmo nome (ignorando
caixa e acento) ganha o `imagem_path` da foto correspondente. Serve para o app do dono e o do
atendente terem foto para mostrar sem ninguém subir uma por uma.

    python tools/copiar_fotos_para_teste.py
"""

from __future__ import annotations

import shutil
import sqlite3
import sys
import unicodedata
from pathlib import Path

TRABALHO = Path.home() / ".gestor_comercial"
TESTE = Path.home() / ".gestor_comercial_teste"


def chave(nome: str) -> str:
    sem_acento = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode()
    return " ".join(sem_acento.casefold().split())


def main() -> int:
    if not TESTE.name.endswith("_teste"):
        print("A pasta de destino precisa terminar em _teste.")
        return 1
    origem = sqlite3.connect(f"file:{TRABALHO / 'gestor_comercial.db'}?mode=ro", uri=True)
    fotos = {
        chave(nome): imagem
        for nome, imagem in origem.execute(
            "select nome, imagem_path from produtos where ativo=1 and arquivado=0 and imagem_path is not null and imagem_path != ''"
        )
    }
    origem.close()

    destino_pasta = TESTE / "uploads" / "thumbnails"
    destino_pasta.mkdir(parents=True, exist_ok=True)
    banco = sqlite3.connect(TESTE / "gestor_comercial.db", timeout=30)
    ligados = sem_par = sem_arquivo = 0
    for produto_id, nome in banco.execute("select id, nome from produtos where arquivado=0").fetchall():
        imagem = fotos.get(chave(nome))
        if imagem is None:
            sem_par += 1
            continue
        arquivo = TRABALHO / "uploads" / "thumbnails" / imagem
        if not arquivo.is_file():
            sem_arquivo += 1
            continue
        shutil.copy2(arquivo, destino_pasta / imagem)
        banco.execute("update produtos set imagem_path=? where id=?", (imagem, produto_id))
        ligados += 1
    banco.commit()
    banco.close()
    print(f"{ligados} produtos de teste ligados a uma foto; {sem_par} sem produto igual no trabalho; {sem_arquivo} com arquivo ausente.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
