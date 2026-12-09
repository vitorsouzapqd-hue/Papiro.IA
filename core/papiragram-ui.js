(function () {
  "use strict";

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, primary = false) {
    const node = element("button", text, "mh-btn " + (primary ? "mh-btn--primary" : "mh-btn--secondary"));
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function httpsUrl(value) {
    if (typeof value !== "string" || !value) return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url : null;
    } catch (error) { return null; }
  }

  function localDate(timeZone, now = new Date()) {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: timeZone || undefined, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(now);
    const value = type => parts.find(part => part.type === type).value;
    return [value("year"), value("month"), value("day")].join("-");
  }

  function dialog(className, title) {
    const root = element("dialog", null, className);
    root.setAttribute("aria-label", title);
    const close = button("Fechar", () => root.close());
    root.addEventListener("close", () => root.remove(), { once: true });
    document.body.append(root);
    return { root, close };
  }

  window.mhPapiragramUi = Object.freeze({ element, button, httpsUrl, localDate, dialog });
})();
