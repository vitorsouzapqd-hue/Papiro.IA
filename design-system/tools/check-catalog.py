#!/usr/bin/env python3
"""Valida integridade entre Estudos/core/catalog.js e os arquivos HTML em materias/."""

import os
import re
import sys


def main() -> int:
    root = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
    catalog_path = os.path.join(root, "core", "catalog.js")
    materias_dir = os.path.join(root, "materias")

    if not os.path.isfile(catalog_path):
        print(f"ERRO: catalogo nao encontrado em {catalog_path}")
        return 1

    with open(catalog_path, "r", encoding="utf-8") as f:
        text = f.read()

    hrefs = re.findall(r'href\s*:\s*["\']([^"\']+)["\']', text)
    if "mhLibraryBuildCatalog" in text and not hrefs:
        for req in ("core/library.js", "bateria.html", "mapa.html"):
            if not os.path.isfile(os.path.join(root, req.replace("/", os.sep))):
                print(f"ERRO: arquivo obrigatorio do catalogo dinamico ausente: {req}")
                return 1
        if os.path.isdir(materias_dir):
            for dirpath, _, filenames in os.walk(materias_dir):
                for fn in filenames:
                    if fn.lower().endswith(".html"):
                        print("ERRO: materias/ ainda contem HTML estatico com catalogo dinamico ativo.")
                        return 1
        print("OK: catalogo dinamico privado (core/library.js + bateria.html + mapa.html) integro.")
        return 0

    if not hrefs:
        print("ERRO: nenhum href encontrado em core/catalog.js")
        return 1

    errors = []
    seen = set()
    for h in hrefs:
        norm = h.replace("\\", "/")
        if norm in seen:
            errors.append(f"Duplicado no catalog.js: {norm}")
        seen.add(norm)
        target = os.path.join(root, norm.replace("/", os.sep))
        if not os.path.isfile(target):
            errors.append(f"Link quebrado no catalog.js (arquivo nao existe): {norm}")

    if os.path.isdir(materias_dir):
        disk_files = set()
        for dirpath, _, filenames in os.walk(materias_dir):
            for fn in filenames:
                if fn.lower().endswith(".html"):
                    rel = os.path.relpath(os.path.join(dirpath, fn), root).replace("\\", "/")
                    disk_files.add(rel)

        orphans = sorted(disk_files - seen)
        for o in orphans:
            errors.append(f"Arquivo orfao em materias/ (faltando no catalog.js): {o}")

    if errors:
        print("ERRO DE INTEGRIDADE DO CATALOGO:")
        for e in errors:
            print(f" - {e}")
        return 1

    print(f"OK: {len(hrefs)} item(ns) no catalogo conferido(s), sem arquivo orfao nem link quebrado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
