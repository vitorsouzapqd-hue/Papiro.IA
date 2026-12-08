# Checklist antes de entregar uma alteração

- [ ] Apenas tokens `var(--...)` de `design-system/tokens.css` e classes `mh-` existentes em `componentes.css` (sem `#hex`, `rgb()`, `hsl()` ou `font-family` literal).
- [ ] Testado em `data-theme="light"` e `data-theme="dark"`.
- [ ] Botões só com ícone têm `aria-label` (e tooltip `data-tip` quando aplicável).
- [ ] Atalhos de teclado (`keydown`) ignoram eventos quando o foco está em `INPUT`, `TEXTAREA` ou `SELECT`.
- [ ] Ações destrutivas (limpar/zerar) exigem confirmação em 2 etapas.
- [ ] Qualquer nova chave em `localStorage` usa prefixo `mh-estudos-`.
- [ ] Todo novo arquivo em `materias/` está registrado em `core/catalog.js`.
- [ ] Os 3 validadores passaram com código `0` (`check-design-system.py`, `check-bateria.py`, `check-catalog.py`).
