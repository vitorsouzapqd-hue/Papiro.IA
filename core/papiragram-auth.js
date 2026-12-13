(function (root) {
  "use strict";

  const SESSION_KEY = "mh-sync-session";
  const AUTHERR_KEY = "mh-sync-auth-error";

  function el(tag, text, className) {
    const node = root.document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function svgIcon(paths, size = 18) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = root.document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const [tag, attrs] of paths) {
      const child = root.document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) child.setAttribute(k, String(v));
      svg.append(child);
    }
    return svg;
  }

  const AUTH_ICONS = {
    mail: () => svgIcon([
      ["rect", { x: 2, y: 4, width: 20, height: 16, rx: 2 }],
      ["path", { d: "m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" }]
    ]),
    lock: () => svgIcon([
      ["rect", { x: 3, y: 11, width: 18, height: 11, rx: 2 }],
      ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4" }]
    ]),
    user: () => svgIcon([
      ["path", { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" }],
      ["circle", { cx: 12, cy: 7, r: 4 }]
    ]),
    eye: () => svgIcon([
      ["path", { d: "M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" }],
      ["circle", { cx: 12, cy: 12, r: 3 }]
    ]),
    eyeOff: () => svgIcon([
      ["path", { d: "M9.88 9.88a3 3 0 1 0 4.24 4.24" }],
      ["path", { d: "M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" }],
      ["path", { d: "M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" }],
      ["line", { x1: 2, y1: 2, x2: 22, y2: 22 }]
    ]),
    close: () => svgIcon([
      ["path", { d: "M18 6 6 18" }],
      ["path", { d: "m6 6 12 12" }]
    ], 18)
  };

  function decodeJwtPayload(token) {
    try {
      const part = String(token || "").split(".")[1];
      if (!part) return {};
      const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
      const json = root.atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
      return JSON.parse(json);
    } catch (_) {
      return {};
    }
  }

  function persistSession(data) {
    if (!data || !data.access_token) return false;
    const jwt = decodeJwtPayload(data.access_token);
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || "",
      expires_at: Number(data.expires_at) || (now + Number(data.expires_in || 3600)),
      user_id: (data.user && data.user.id) || jwt.sub || "",
      email: (data.user && data.user.email) || jwt.email || ""
    };
    try {
      root.localStorage?.setItem(SESSION_KEY, JSON.stringify(payload));
      root.localStorage?.removeItem(AUTHERR_KEY);
    } catch (_) {}
    root.document?.dispatchEvent(new CustomEvent("mh-auth-changed", { detail: { signedIn: true } }));
    return true;
  }

  function humanizeAuthError(rawMsg, status) {
    const msg = String(rawMsg || "").trim();
    if (/invalid login credentials|invalid_credentials/i.test(msg)) return "E-mail ou senha incorretos";
    if (/already registered|already exists|user_already_exists/i.test(msg)) return "Este e-mail já possui cadastro";
    if (/invalid.*email|unable to validate email/i.test(msg)) return "Informe um e-mail válido";
    if (/password.*6|at least 6|weak_password/i.test(msg)) return "A senha precisa ter pelo menos 6 caracteres";
    if (/email not confirmed/i.test(msg)) return "Confirme seu e-mail para continuar";
    if (/rate limit|too many requests/i.test(msg) || status === 429) return "Muitas tentativas. Aguarde um instante e tente de novo";
    if (/failed to fetch|network/i.test(msg)) return "Sem conexão no momento. Tente de novo";
    return msg || "Não foi possível concluir agora. Tente de novo";
  }

  async function postAuth(path, bodyObj) {
    const cfg = root.ESTUDOS_SYNC_CONFIG || {};
    const base = String(cfg.url || "").replace(/\/+$/, "");
    if (!base || !cfg.anonKey) {
      throw new Error("Configuração de conta indisponível neste ambiente");
    }
    let res;
    try {
      res = await root.fetch(base + path, {
        method: "POST",
        headers: { apikey: cfg.anonKey, "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj)
      });
    } catch (_) {
      throw new Error("Sem conexão no momento. Tente de novo");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const raw = data?.msg || data?.error_description || data?.message || ("HTTP " + res.status);
      throw new Error(humanizeAuthError(raw, res.status));
    }
    return data;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
  }

  function buildField({ id, label, type = "text", placeholder = "", autocomplete = "off", icon = null, passwordToggle = false, hint = "", enterKeyHint = "next" }) {
    const group = el("div", null, "pg-auth-field");
    const lbl = el("label", label, "pg-auth-label");
    lbl.htmlFor = id;

    const wrap = el("div", null, "pg-auth-input-wrap");
    if (icon) {
      const ico = el("span", null, "pg-auth-input-ico");
      ico.append(icon);
      wrap.append(ico);
    }

    const input = el("input", null, "pg-auth-input" + (icon ? " has-left-ico" : "") + (passwordToggle ? " has-right-btn" : ""));
    input.id = id;
    input.type = type;
    input.placeholder = placeholder;
    input.autocomplete = autocomplete;
    input.enterKeyHint = enterKeyHint;
    if (type === "email") {
      input.inputMode = "email";
      input.autocapitalize = "none";
    }
    wrap.append(input);

    if (passwordToggle) {
      const eyeBtn = el("button", null, "pg-auth-eye-btn");
      eyeBtn.type = "button";
      eyeBtn.setAttribute("aria-label", "Mostrar senha");
      eyeBtn.setAttribute("aria-pressed", "false");
      eyeBtn.append(AUTH_ICONS.eye());
      eyeBtn.addEventListener("click", () => {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        eyeBtn.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha");
        eyeBtn.setAttribute("aria-pressed", String(show));
        eyeBtn.replaceChildren(show ? AUTH_ICONS.eyeOff() : AUTH_ICONS.eye());
      });
      wrap.append(eyeBtn);
    }

    group.append(lbl, wrap);
    if (hint) group.append(el("span", hint, "pg-auth-hint"));
    return { group, input };
  }

  function renderAuthCard(container, { initialTab = "login", closable = false, onClose = null, onSuccess = null } = {}) {
    if (!container) return null;
    const doc = root.document;
    let mode = initialTab === "signup" ? "signup" : (initialTab === "recover" ? "recover" : "login");
    let busy = false;
    let savedEmail = "";

    const card = el("div", null, "pg-auth-card");
    if (closable && typeof onClose === "function") {
      const closeBtn = el("button", null, "ig-icon-btn pg-auth-close");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Fechar tela de entrada");
      closeBtn.append(AUTH_ICONS.close());
      closeBtn.addEventListener("click", onClose);
      card.append(closeBtn);
    }

    const head = el("div", null, "pg-auth-head");
    const ring = el("div", null, "pg-auth-ring");
    ring.setAttribute("aria-hidden", "true");
    const ringIn = el("div", null, "pg-auth-ring-in");
    const logoImg = el("img", null, "pg-auth-logo");
    logoImg.width = 192;
    logoImg.height = 192;
    logoImg.decoding = "async";
    logoImg.src = "icons/icon-192.png";
    logoImg.alt = "Papiragram";
    ringIn.append(logoImg);
    ring.append(ringIn);

    const wordmark = el("span", "Papiragram", "ig-brand__word ig-wordmark-font pg-auth-wordmark");
    const subtitle = el("p", "Seu treino diário de questões em ritmo de feed", "pg-auth-sub");
    head.append(ring, wordmark, subtitle);

    const tablist = el("div", null, "pg-auth-tabs");
    tablist.setAttribute("role", "tablist");
    const tabLogin = el("button", "Entrar", "pg-auth-tab");
    tabLogin.type = "button";
    tabLogin.setAttribute("role", "tab");
    const tabSignup = el("button", "Criar conta", "pg-auth-tab");
    tabSignup.type = "button";
    tabSignup.setAttribute("role", "tab");
    tablist.append(tabLogin, tabSignup);

    const bodySlot = el("div", null, "pg-auth-body");
    card.append(head, tablist, bodySlot);
    container.replaceChildren(card);

    function makeAlert(msg, kind = "error") {
      const box = el("div", msg, "pg-auth-alert is-" + kind);
      box.setAttribute("role", kind === "error" ? "alert" : "status");
      return box;
    }

    function setButtonLoading(btn, loading, idleLabel, busyLabel) {
      btn.disabled = loading;
      btn.replaceChildren();
      if (loading) {
        btn.append(el("span", null, "pg-auth-spinner"), el("span", busyLabel));
      } else {
        btn.textContent = idleLabel;
      }
    }

    function syncTabs() {
      const showTabs = mode !== "recover";
      tablist.hidden = !showTabs;
      tabLogin.setAttribute("aria-selected", String(mode === "login"));
      tabLogin.classList.toggle("is-active", mode === "login");
      tabSignup.setAttribute("aria-selected", String(mode === "signup"));
      tabSignup.classList.toggle("is-active", mode === "signup");
    }

    function renderForm() {
      syncTabs();
      bodySlot.replaceChildren();
      const form = el("form", null, "pg-auth-form");
      form.noValidate = true;

      const alertSlot = el("div", null, "pg-auth-alert-slot");

      if (mode === "recover") {
        const recHead = el("div", null, "pg-auth-recover-head");
        recHead.append(
          el("h2", "Recuperar senha", "pg-auth-recover-title"),
          el("p", "Informe seu e-mail para receber o link de redefinição", "pg-auth-recover-copy")
        );
        const emailField = buildField({
          id: "pg-auth-recover-email",
          label: "E-mail",
          type: "email",
          placeholder: "voce@exemplo.com",
          autocomplete: "email",
          enterKeyHint: "send",
          icon: AUTH_ICONS.mail()
        });
        emailField.input.value = savedEmail;

        const submitBtn = el("button", "Enviar link de recuperação", "pg-auth-submit");
        submitBtn.type = "submit";

        const backBtn = el("button", "← Voltar para o login", "pg-auth-back-link");
        backBtn.type = "button";
        backBtn.addEventListener("click", () => {
          if (busy) return;
          savedEmail = emailField.input.value.trim() || savedEmail;
          mode = "login";
          renderForm();
        });

        form.addEventListener("submit", async e => {
          e.preventDefault();
          if (busy) return;
          const email = emailField.input.value.trim();
          savedEmail = email;
          alertSlot.replaceChildren();
          if (!isValidEmail(email)) {
            alertSlot.append(makeAlert("Informe um e-mail válido"));
            emailField.input.focus();
            return;
          }
          busy = true;
          setButtonLoading(submitBtn, true, "Enviar link de recuperação", "Enviando link...");
          try {
            const redirectTo = root.location.origin + "/reels.html";
            await postAuth("/auth/v1/recover", { email, redirect_to: redirectTo });
            alertSlot.append(makeAlert("Enviamos um link para o seu e-mail. Verifique sua caixa de entrada e spam.", "success"));
          } catch (err) {
            alertSlot.append(makeAlert(err.message));
          } finally {
            busy = false;
            setButtonLoading(submitBtn, false, "Enviar link de recuperação", "Enviando link...");
          }
        });

        form.append(recHead, emailField.group, alertSlot, submitBtn, backBtn);
        bodySlot.append(form);
        emailField.input.focus();
        return;
      }

      if (mode === "login") {
        const emailField = buildField({
          id: "pg-auth-login-email",
          label: "E-mail",
          type: "email",
          placeholder: "voce@exemplo.com",
          autocomplete: "email",
          icon: AUTH_ICONS.mail()
        });
        emailField.input.value = savedEmail;

        const passField = buildField({
          id: "pg-auth-login-pass",
          label: "Senha",
          type: "password",
          placeholder: "Sua senha",
          autocomplete: "current-password",
          enterKeyHint: "go",
          icon: AUTH_ICONS.lock(),
          passwordToggle: true
        });

        const forgotRow = el("div", null, "pg-auth-forgot-row");
        const forgotBtn = el("button", "Esqueci minha senha", "pg-auth-forgot-link");
        forgotBtn.type = "button";
        forgotBtn.addEventListener("click", () => {
          if (busy) return;
          savedEmail = emailField.input.value.trim();
          mode = "recover";
          renderForm();
        });
        forgotRow.append(forgotBtn);

        const submitBtn = el("button", "Entrar no Papiragram", "pg-auth-submit");
        submitBtn.type = "submit";

        form.addEventListener("submit", async e => {
          e.preventDefault();
          if (busy) return;
          const email = emailField.input.value.trim();
          const password = passField.input.value;
          savedEmail = email;
          alertSlot.replaceChildren();
          if (!isValidEmail(email)) {
            alertSlot.append(makeAlert("Informe um e-mail válido"));
            emailField.input.focus();
            return;
          }
          if (!password) {
            alertSlot.append(makeAlert("Informe sua senha"));
            passField.input.focus();
            return;
          }
          busy = true;
          setButtonLoading(submitBtn, true, "Entrar no Papiragram", "Entrando...");
          try {
            const data = await postAuth("/auth/v1/token?grant_type=password", { email, password });
            persistSession(data);
            if (typeof onSuccess === "function") onSuccess(data);
          } catch (err) {
            alertSlot.append(makeAlert(err.message));
          } finally {
            busy = false;
            setButtonLoading(submitBtn, false, "Entrar no Papiragram", "Entrando...");
          }
        });

        form.append(emailField.group, passField.group, forgotRow, alertSlot, submitBtn);
        bodySlot.append(form);
        return;
      }

      // Aba Criar conta
      const nameField = buildField({
        id: "pg-auth-signup-name",
        label: "Como quer ser chamado",
        type: "text",
        placeholder: "Seu nome ou apelido (opcional)",
        autocomplete: "name",
        icon: AUTH_ICONS.user()
      });

      const emailField = buildField({
        id: "pg-auth-signup-email",
        label: "E-mail",
        type: "email",
        placeholder: "voce@exemplo.com",
        autocomplete: "email",
        icon: AUTH_ICONS.mail()
      });
      emailField.input.value = savedEmail;

      const passField = buildField({
        id: "pg-auth-signup-pass",
        label: "Criar senha",
        type: "password",
        placeholder: "Crie uma senha",
        autocomplete: "new-password",
        enterKeyHint: "go",
        icon: AUTH_ICONS.lock(),
        passwordToggle: true,
        hint: "Mínimo de 6 caracteres"
      });

      const submitBtn = el("button", "Criar conta e começar", "pg-auth-submit");
      submitBtn.type = "submit";

      form.addEventListener("submit", async e => {
        e.preventDefault();
        if (busy) return;
        const fullName = nameField.input.value.trim();
        const email = emailField.input.value.trim();
        const password = passField.input.value;
        savedEmail = email;
        alertSlot.replaceChildren();
        if (!isValidEmail(email)) {
          alertSlot.append(makeAlert("Informe um e-mail válido"));
          emailField.input.focus();
          return;
        }
        if (password.length < 6) {
          alertSlot.append(makeAlert("A senha precisa ter pelo menos 6 caracteres"));
          passField.input.focus();
          return;
        }
        busy = true;
        setButtonLoading(submitBtn, true, "Criar conta e começar", "Criando conta...");
        try {
          const back = root.location.origin + root.location.pathname;
          const body = { email, password };
          if (fullName) body.data = { full_name: fullName };
          const data = await postAuth("/auth/v1/signup?redirect_to=" + encodeURIComponent(back), body);
          if (persistSession(data)) {
            if (typeof onSuccess === "function") onSuccess(data);
          } else {
            alertSlot.append(makeAlert("Conta criada! Verifique seu e-mail para confirmar e entrar.", "success"));
          }
        } catch (err) {
          alertSlot.append(makeAlert(err.message));
        } finally {
          busy = false;
          setButtonLoading(submitBtn, false, "Criar conta e começar", "Criando conta...");
        }
      });

      form.append(nameField.group, emailField.group, passField.group, alertSlot, submitBtn);
      bodySlot.append(form);
    }

    tabLogin.addEventListener("click", () => {
      if (busy || mode === "login") return;
      const curEmail = bodySlot.querySelector('input[type="email"]')?.value?.trim();
      if (curEmail) savedEmail = curEmail;
      mode = "login";
      renderForm();
    });

    tabSignup.addEventListener("click", () => {
      if (busy || mode === "signup") return;
      const curEmail = bodySlot.querySelector('input[type="email"]')?.value?.trim();
      if (curEmail) savedEmail = curEmail;
      mode = "signup";
      renderForm();
    });

    renderForm();
    return card;
  }

  function openAuthModal({ initialTab = "login", closable = true, onSuccess = null } = {}) {
    const doc = root.document;
    if (!doc) return null;
    const prev = doc.getElementById("pg-auth-backdrop");
    if (prev) prev.remove();

    const backdrop = el("div", null, "pg-auth-backdrop");
    backdrop.id = "pg-auth-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Entrar ou criar conta no Papiragram");

    const close = () => {
      backdrop.remove();
      backdrop.removeEventListener("keydown", onEsc);
    };
    const onEsc = e => {
      if (closable && e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    backdrop.addEventListener("keydown", onEsc);
    if (closable) {
      backdrop.addEventListener("click", e => { if (e.target === backdrop) close(); });
    }

    renderAuthCard(backdrop, {
      initialTab,
      closable,
      onClose: close,
      onSuccess: data => {
        close();
        if (typeof onSuccess === "function") onSuccess(data);
      }
    });
    doc.body.append(backdrop);
    return backdrop;
  }

  // No ecossistema Papiragram, substitui o modal legado "Sincronização na nuvem" quando deslogado
  if (root.mhSync && typeof root.mhSync.openPanel === "function") {
    const legacyOpenPanel = root.mhSync.openPanel;
    root.mhSync.openPanel = function () {
      let hasSession = false;
      try {
        const raw = root.localStorage?.getItem(SESSION_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        hasSession = Boolean(parsed?.access_token);
      } catch (_) {}
      if (!hasSession) {
        return openAuthModal({ initialTab: "login", closable: true });
      }
      return legacyOpenPanel();
    };
  }

  const authModule = Object.freeze({
    openAuthModal,
    renderAuthCard,
    humanizeAuthError
  });

  if (typeof module === "object" && module.exports) {
    module.exports = authModule;
  } else {
    root.Papiragram = Object.assign(root.Papiragram || {}, { auth: authModule });
  }
})(typeof window !== "undefined" ? window : globalThis);
