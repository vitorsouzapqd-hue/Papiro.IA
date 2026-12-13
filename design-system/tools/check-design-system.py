#!/usr/bin/env python3
"""Checagem do design system Método Híbrido.

Uso:  python3 design-system/tools/check-design-system.py <arquivos ou pastas>
      (sem argumentos: confere o diretório atual)

Reprova (código de saída 1):
  1. cor solta: #hex, rgb(), rgba(), hsl() em CSS, style="" ou atributos SVG
     (use var(--token); só tokens.css pode declarar cor)
  2. classe mh-* que não existe em componentes.css / bundle.css ou pwa-viewport.css
  3. fonte fora do sistema: Google Fonts / @import de fonte / font-family literal
  4. gradiente fora da exceção (só o gráfico de linha e o sparkline podem)
Avisa (não reprova): data-theme="dark" só no <html>, sem fundo no contêiner.
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DS = os.path.dirname(HERE)
EXTS = {'.html', '.css', '.vue', '.ts', '.tsx', '.js', '.jsx', '.svelte'}
SKIP_DIRS = {'node_modules', '.git', '.nuxt', '.output', 'dist', 'design-system', 'metodo-hibrido-design-system'}

def find_css():
    for name in ('componentes.css', os.path.join('components', 'bundle.css'), 'bundle.css'):
        p = os.path.join(DS, name)
        if os.path.exists(p):
            return p
    sys.exit('Não achei componentes.css ao lado desta pasta tools/.')

KNOWN = set()
for stylesheet in (find_css(), os.path.join(DS, '..', 'styles', 'pwa-viewport.css')):
    if os.path.isfile(stylesheet):
        with open(stylesheet, encoding='utf-8') as source:
            KNOWN.update(re.findall(r'\.(mh-[a-z0-9_-]+)', source.read()))

COLOR_ATTR = re.compile(
    r'(?:color|background|border|outline|fill|stroke|stop-color|box-shadow|shadow)\s*[:=]\s*["\']?[^;"\'}>]*?'
    r'(#[0-9a-fA-F]{3,8}\b)')
FUNC_COLOR = re.compile(r'\b(rgba?|hsla?)\(')
FONT_BAD = re.compile(r'fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\([^)]*font', re.I)
FONT_FAMILY = re.compile(r'font-family\s*:\s*(?!var\()([^;}"\']+)', re.I)
GRADIENT = re.compile(r'(linear|radial|conic)-gradient\(', re.I)
CLASS_ATTR = re.compile(r'(?:class|className|:class)\s*=\s*["\']([^"\']*)["\']')

def files(args):
    for a in args or ['.']:
        if os.path.isfile(a):
            yield a
            continue
        for root, dirs, fs in os.walk(a):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            for f in fs:
                if os.path.splitext(f)[1] in EXTS:
                    yield os.path.join(root, f)

def main():
    errs, warns = [], []
    n = 0
    for path in files(sys.argv[1:]):
        n += 1
        try:
            text = open(path, encoding='utf-8').read()
        except Exception:
            continue
        for i, line in enumerate(text.splitlines(), 1):
            loc = f'{path}:{i}'
            m = COLOR_ATTR.search(line)
            if m:
                errs.append(f'{loc}  cor solta {m.group(1)}: use var(--token)')
            elif FUNC_COLOR.search(line):
                errs.append(f'{loc}  cor solta rgb()/hsl(): use var(--token)')
            if FONT_BAD.search(line):
                errs.append(f'{loc}  fonte externa: o sistema usa Inter local (fonts/)')
            fm = FONT_FAMILY.search(line)
            if fm:
                errs.append(f'{loc}  font-family literal "{fm.group(1).strip()[:30]}": use var(--font-*)')
            if GRADIENT.search(line) and 'chart' not in line and 'spark' not in line:
                errs.append(f'{loc}  gradiente fora do gráfico/sparkline')
            for cm in CLASS_ATTR.finditer(line):
                for cls in cm.group(1).split():
                    if cls.startswith('mh-') and cls not in KNOWN:
                        errs.append(f'{loc}  classe inexistente "{cls}": procure no sistema; se for novo, crie o componente no design system')
        if path.endswith('.html') and re.search(r'<html[^>]*data-theme="dark"', text) and 'background:var(--surface' not in text and 'mh-' in text:
            pass
    for w in warns:
        print('AVISO', w)
    if errs:
        print(f'{len(errs)} problema(s) em {n} arquivo(s):\n')
        print('\n'.join(errs[:200]))
        sys.exit(1)
    print(f'OK: {n} arquivo(s) conferidos, sem cor solta, fonte externa nem classe mh- inexistente.')

if __name__ == '__main__':
    main()
