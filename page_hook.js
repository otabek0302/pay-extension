// page_hook.js - Injected into page context for network interception

(function () {
  if (window.__pvHookInstalled) return;
  window.__pvHookInstalled = true;

  const emit = (detail) => {
    try { window.dispatchEvent(new CustomEvent("pv:net", { detail })); } catch {}
  };

  const _fetch = window.fetch;
  window.fetch = async function(input, init = {}) {
    let url = typeof input === "string" ? input : input?.url || "";
    let method = (init.method || "GET").toUpperCase();
    let bodyJson = null;
    try { if (init.body && typeof init.body === "string") bodyJson = JSON.parse(init.body); } catch {}

    const res = await _fetch.apply(this, arguments);

    let resJson = null;
    try {
      const clone = res.clone();
      const ct = clone.headers.get("content-type") || "";
      if (ct.includes("application/json")) resJson = await clone.json();
    } catch {}

    emit({ kind: "fetch", url, method, body: bodyJson, response: resJson });
    return res;
  };

  const _open = XMLHttpRequest.prototype.open;
  const _send = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url) {
    this.__pv = { method: (method || "GET").toUpperCase(), url: String(url || "") };
    return _open.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function(body) {
    let bodyJson = null;
    try { if (typeof body === "string") bodyJson = JSON.parse(body); } catch {}
    this.addEventListener("load", function() {
      let resJson = null;
      try {
        const ct = this.getResponseHeader("content-type") || "";
        if (ct.includes("application/json") && this.responseText) resJson = JSON.parse(this.responseText);
      } catch {}
      emit({
        kind: "xhr",
        url: this.__pv?.url || "",
        method: this.__pv?.method || "GET",
        body: bodyJson,
        response: resJson
      });
    });
    return _send.apply(this, arguments);
  };
})();