#!/usr/bin/env python3
"""Validador automático de qualidade e anti-viés para baterias em HTML.

Verifica:
1. Carregamento de tokens.css e estudos-runtime.js;
2. Proporção equilibrada em questões Certo/Errado (35%–65%);
3. Distribuição uniforme entre alternativas A–E (nenhuma letra > 32% nem 0% quando >= 10 itens);
4. Ausência de rótulos de nível/formato dentro de `cat` (ex.: "Nota 9", "Pá-Pum").
5. Frente, verso, explicação opcional e tempo dos itens do formato flashcard.
"""

from __future__ import annotations

import pathlib
import re
import sys

LETTERS = ["A", "B", "C", "D", "E"]
FORBIDDEN_CAT_TERMS = ("nota 9", "pá-pum", "pa-pum", "bateria", "múltipla escolha")
FLASHCARD_LIMITS = {"front": 80, "back": 140, "explanation": 160}
JS_STRING = r"""(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)"""
JS_TOKEN = re.compile(r"//[^\n]*|/\*[\s\S]*?\*/|" + JS_STRING + r"|[A-Za-z_$]\w*|-?\d+(?:\.\d+)?|[^\s]", re.DOTALL)


def extract_bank_block(html: str) -> str:
    m = re.search(r"const\s+BANK\s*=\s*\[(.*?)\];", html, re.DOTALL)
    return m.group(1) if m else ""


def split_objects(bank_body: str) -> list[str]:
    objs: list[str] = []
    depth = 0
    in_str: str | None = None
    escaped = False
    start = -1

    for i, ch in enumerate(bank_body):
        if escaped:
            escaped = False
            continue
        if ch == "\\" and in_str is not None:
            escaped = True
            continue
        if ch in ('"', "'", "`"):
            if in_str is None:
                in_str = ch
            elif in_str == ch:
                in_str = None
            continue
        if in_str is not None:
            continue
        if ch == "{":
            if depth == 0:
                start = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and start != -1:
                objs.append(bank_body[start : i + 1])
                start = -1
    return objs


def js_fields(obj: str) -> dict[str, str]:
    tokens = [match for match in JS_TOKEN.finditer(obj) if not match[0].startswith(("//", "/*"))]
    fields = {}
    depth = 0
    start = None
    for index, match in enumerate(tokens):
        token = match[0]
        if depth == 1 and token in (",", "}") and start is not None:
            name, offset = start
            fields[name] = obj[offset:match.start()].strip()
            start = None
        if depth == 1 and index + 1 < len(tokens) and tokens[index + 1][0] == ":":
            start = (token.strip("\"'"), tokens[index + 1].end())
        if token in ("{", "[", "("):
            depth += 1
        elif token in ("}", "]", ")"):
            depth -= 1
    return fields


def js_text(literal: str) -> str | None:
    if not re.fullmatch(JS_STRING, literal, re.DOTALL):
        return None
    escapes = {"n": "\n", "r": "\r", "t": "\t", "\n": "", "\r\n": ""}

    def unescape(match: re.Match[str]) -> str:
        value = match[1]
        if len(value) > 1 and value[0] in "ux":
            return chr(int(value[1:].strip("{}"), 16))
        return escapes.get(value, value)

    try:
        return re.sub(r"\\(u\{[0-9A-Fa-f]{1,6}\}|u[0-9A-Fa-f]{4}|x[0-9A-Fa-f]{2}|\r\n|.)",
                      unescape, literal[1:-1], flags=re.DOTALL).strip()
    except ValueError:
        return None


def check_flashcard(fields: dict[str, str], index: int) -> list[str]:
    def pick(*names: str, default: str = "") -> str:
        return next((fields[name] for name in names if fields.get(name) not in (None, "null", "undefined")), default)

    body = pick("back", "ponto_chave", "comentario", "why", "answer")
    values = {
        "front": pick("front", "enunciado", "q", "question", "headline", "text"),
        "back": body or pick("explanation"),
        "explanation": pick("explicacao", default=pick("explanation", default='""') if body else '""'),
    }
    errors = []
    for name, literal in values.items():
        value = js_text(literal)
        limit = FLASHCARD_LIMITS[name]
        if value is None or (name != "explanation" and not value) or len(value) > limit:
            required = "texto não vazio de até" if name != "explanation" else "texto de até"
            errors.append(f"Q{index}: flashcard: {name} deve ser {required} {limit} caracteres")
        elif name == "front" and len(re.split(r"\r?\n", value)) > 2:
            errors.append(f"Q{index}: flashcard: front deve ter até 2 linhas")
    if "timer_seconds" in fields and not re.fullmatch(r"10(?:\.0+)?", fields["timer_seconds"]):
        errors.append(f"Q{index}: flashcard: timer_seconds deve ser 10")
    for name in ("alternativas", "options", "opcoes"):
        if not re.fullmatch(r"\[\s*\]|null|undefined", fields.get(name, "null")):
            errors.append(f"Q{index}: flashcard: {name} deve estar ausente ou vazio")
    return errors


def check_file(path: pathlib.Path) -> list[str]:
    errors: list[str] = []
    text = path.read_text(encoding="utf-8")

    if "tokens.css" not in text:
        errors.append("Falta carregar design-system/tokens.css")
    if "estudos-runtime.js" not in text:
        errors.append("Falta carregar core/estudos-runtime.js")
    if "bateria-engine.js" not in text:
        errors.append("Falta carregar core/bateria-engine.js")

    bank_body = extract_bank_block(text)
    if not bank_body:
        errors.append("Array `const BANK = [...]` não encontrado")
        return errors

    objs = split_objects(bank_body)
    if not objs:
        errors.append("Nenhuma questão encontrada dentro de BANK")
        return errors

    binary_true = 0
    binary_false = 0
    mc_counts = [0, 0, 0, 0, 0]
    mc_total = 0
    seen_q: dict[str, int] = {}

    for idx, obj in enumerate(objs, 1):
        if "flashcard" in obj:
            fields = js_fields(obj)
            payload = js_fields(fields["content_payload"]) if "content_payload" in fields else {}
            if any(js_text(data.get(label, "")) == "flashcard"
                   for data in (fields, payload) for label in ("formato", "format", "card_type", "type")):
                errors.extend(check_flashcard({**fields, **payload}, idx))
                continue

        q_m = re.search(r'\bq\s*:\s*(["\'])(.*?)\1', obj, re.DOTALL)
        if q_m:
            q_norm = re.sub(r"\s+", " ", q_m.group(2)).strip().lower()
            if q_norm in seen_q:
                errors.append(f"Q{idx}: enunciado duplicado (igual à Q{seen_q[q_norm]})")
            else:
                seen_q[q_norm] = idx

        if not re.search(r"\b(why|whySteps)\s*:", obj):
            errors.append(f"Q{idx}: falta explicação (`why` ou `whySteps`)")
        elif re.search(r'\bwhy\s*:\s*(["\'])\s*\1', obj):
            errors.append(f"Q{idx}: `why` está vazio")

        if re.search(r'\btip\s*:\s*(["\'])\s*\1', obj):
            errors.append(f"Q{idx}: `tip` está vazio")

        cat_m = re.search(r'\bcat\s*:\s*["\']([^"\']+)["\']', obj)
        if cat_m:
            cat_val = cat_m.group(1).strip().lower()
            for bad in FORBIDDEN_CAT_TERMS:
                if bad in cat_val:
                    errors.append(f"Q{idx}: `cat` ('{cat_m.group(1)}') parece nível/formato, deve ser subtópico real")

        ans_m = re.search(r"\banswer\s*:\s*(true|false)\b", obj)
        if ans_m:
            if ans_m.group(1) == "true":
                binary_true += 1
            else:
                binary_false += 1
            continue

        opts_m = re.search(r"\boptions\s*:\s*\[(.*?)\]", obj, re.DOTALL)
        corr_m = re.search(r"\bcorrect\s*:\s*(\d+)", obj)
        if opts_m and corr_m:
            corr_idx = int(corr_m.group(1))
            opts_count = len(re.findall(r'["\'](?:\\.|[^"\'\\])*["\']', opts_m.group(1)))
            if opts_count == 2:
                if corr_idx == 0:
                    binary_true += 1
                else:
                    binary_false += 1
            elif opts_count == 5:
                if 0 <= corr_idx < 5:
                    mc_counts[corr_idx] += 1
                    mc_total += 1
                else:
                    errors.append(f"Q{idx}: índice `correct: {corr_idx}` fora do intervalo 0..4")

    bin_total = binary_true + binary_false
    if bin_total >= 10:
        pct_true = binary_true / bin_total
        if pct_true < 0.35 or pct_true > 0.65:
            errors.append(
                f"Desequilíbrio Certo/Errado: {binary_true} Certos ({pct_true:.0%}) vs {binary_false} Errados — esperado entre 35% e 65%"
            )

    if mc_total >= 10:
        dist_str = ", ".join(f"{LETTERS[i]}={mc_counts[i]}" for i in range(5))
        for i, count in enumerate(mc_counts):
            if count == 0:
                errors.append(f"Viés A–E ({dist_str}): letra {LETTERS[i]} tem 0 respostas corretas")
            elif count / mc_total > 0.32:
                errors.append(
                    f"Viés A–E ({dist_str}): letra {LETTERS[i]} concentra {count}/{mc_total} ({count/mc_total:.0%}) > 32%"
                )

    return errors


def main() -> int:
    if len(sys.argv) < 2:
        print("Uso: python check-bateria.py <arquivo.html ou pasta>")
        return 2

    target = pathlib.Path(sys.argv[1])
    if not target.exists():
        print(f"Erro: caminho não encontrado: {target}")
        return 2

    files = [target] if target.is_file() else sorted(target.rglob("bateria-*.html"))
    if not files:
        print("Nenhum arquivo bateria-*.html encontrado.")
        return 0

    failed = False
    for f in files:
        errs = check_file(f)
        if errs:
            failed = True
            print(f"FALHA: {f}")
            for e in errs:
                print(f"  - {e}")

    if not failed:
        print(f"OK: {len(files)} bateria(s) conferida(s), sem viés de gabarito nem erro estrutural.")
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
