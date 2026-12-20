// Abhyaas provider settings; keys stay in this browser only.
(() => {
  const KEY = "abhyaasProviderSettings";
  const defaults = {
    provider: "gemini",
    providers: {
      gemini: { key: "", model: "gemini-2.5-flash", endpoint: "" },
      claude: { key: "", model: "claude-3-5-haiku-latest", endpoint: "" },
      deepseek: { key: "", model: "deepseek-chat", endpoint: "https://api.deepseek.com/chat/completions" },
      openai: { key: "", model: "gpt-4o-mini", endpoint: "https://api.openai.com/v1/chat/completions" },
      custom: { key: "", model: "", endpoint: "" }
    }
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  function getAll() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!saved || typeof saved !== "object") return clone(defaults);
      const result = clone(defaults);
      result.provider = saved.provider || result.provider;
      Object.keys(result.providers).forEach(id => {
        if (saved.providers && saved.providers[id]) result.providers[id] = { ...result.providers[id], ...saved.providers[id] };
      });
      return result;
    } catch (_) { return clone(defaults); }
  }
  function saveAll(value) { try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch (_) { return false; } }
  window.AbhyaasSettings = {
    getAll,
    getProvider() { return getAll().provider; },
    getCurrent() { const all = getAll(); return all.providers[all.provider]; },
    getApiKey() { return this.getCurrent().key || ""; },
    getModel() { return this.getCurrent().model || ""; },
    saveProvider(provider, key, model, endpoint) {
      const all = getAll();
      if (!all.providers[provider]) return false;
      all.provider = provider;
      all.providers[provider] = { key: String(key || "").trim(), model: String(model || "").trim(), endpoint: String(endpoint || "").trim() };
      return saveAll(all);
    },
    save(key, model) { return this.saveProvider("gemini", key, model, ""); }
  };
})();
