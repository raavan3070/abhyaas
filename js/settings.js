// Abhyaas - Settings Management

window.AbhyaasSettings = {
  getApiKey() {
    return window.AbhyaasStorage.get("gkey", "");
  },

  getModel() {
    return window.AbhyaasStorage.get(
      "gmodel",
      "gemini-2.5-flash"
    );
  },

  save(apiKey, model) {
    const keySaved = window.AbhyaasStorage.set(
      "gkey",
      apiKey.trim()
    );

    const modelSaved = window.AbhyaasStorage.set(
      "gmodel",
      model.trim() || "gemini-2.5-flash"
    );

    return keySaved && modelSaved;
  }
};
