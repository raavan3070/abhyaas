// Abhyaas - Universal Settings

window.AbhyaasSettings = {
  getProvider() {
    return AbhyaasStorage.get("provider", "gemini");
  },

  getApiKey() {
    return AbhyaasStorage.get(
      "key_" + this.getProvider(), ""
    );
  },

  getModel() {
    const p = this.getProvider();

    return AbhyaasStorage.get(
      "model_" + p,
      AbhyaasProviders.getDefaults(p).model
    );
  },

  getEndpoint() {
    const p = this.getProvider();

    return AbhyaasStorage.get(
      "endpoint_" + p,
      AbhyaasProviders.getDefaults(p).endpoint
    );
  },

  save(key, model, provider, endpoint) {
    const p = provider || "gemini";

    const results = [
      AbhyaasStorage.set("provider", p),
      AbhyaasStorage.set("key_" + p, key.trim()),
      AbhyaasStorage.set("model_" + p, model.trim()),
      AbhyaasStorage.set("endpoint_" + p, endpoint.trim())
    ];

    return results.every(Boolean);
  }
};
