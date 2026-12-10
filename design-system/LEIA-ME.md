# Design System · Papiro IA

Base visual derivada do sistema Método Híbrido (HTML/CSS puros com tokens), aplicada à marca **Papiro IA** (ícone oficial em `assets/brand/` com `papiro-icon-64.png` no `.mh-brand__mark`, `favicon-32.png` / `favicon.ico` na aba e `apple-touch-icon.png` / `papiro-icon-192.png` / `papiro-icon-512.png` via `manifest.webmanifest`).

## Arquivos presentes

- `tokens.css` / `tokens.json`: tokens de cor (Acervo `--surface-*` e Papiragram `--ig-*`), tipografia, espaçamento, raio e sombra (`light` e `dark`).
- `componentes.css`: classes `mh-` oficiais do sistema.
- `papiragram-feed.css`, `papiragram-onboarding.css`, `papiragram-community.css`, `papiragram-progress.css`: estilos do ecossistema Papiragram.
- `REGRAS.md`, `PADRAO-PAPIRAGRAM.md` e `CHECKLIST.md`: princípios visuais, guia de criação de telas/componentes do Papiragram e conferência de acessibilidade/tema.
- `fonts/`: fontes locais Inter (`inter-latin-wght-normal.woff2`) e Grand Hotel (`grand-hotel-latin.woff2` para `.ig-wordmark-font`).
- `icons/lucide.min.js`: ícones SVG locais.
- `tools/`: validadores automáticos (`check-design-system.py`, `check-bateria.py`, `check-catalog.py`).
