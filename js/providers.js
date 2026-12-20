// Abhyaas - Universal AI Provider

window.AbhyaasProviders = {
  defaults: {
    gemini: {
      model: "gemini-2.5-flash",
      endpoint: ""
    },
    claude: {
      model: "claude-sonnet-4-5",
      endpoint: "https://api.anthropic.com/v1/messages"
    },
    deepseek: {
      model: "deepseek-chat",
      endpoint: "https://api.deepseek.com/chat/completions"
    },
    openai: {
      model: "gpt-4.1-mini",
      endpoint: "https://api.openai.com/v1/chat/completions"
    },
    custom: {
      model: "",
      endpoint: ""
    }
  },

  getDefaults(provider) {
    return this.defaults[provider] || this.defaults.custom;
  },

  async generate(provider, key, model, prompt, endpoint = "") {
    if (!key || !model) {
      throw new Error("API key aur model ID required hain.");
    }

    const config = this.getDefaults(provider);
    let url = endpoint || config.endpoint;
    let headers = { "Content-Type": "application/json" };
    let body;

    if (provider === "gemini") {
      url = "https://generativelanguage.googleapis.com/v1beta/models/"
        + encodeURIComponent(model) + ":generateContent";

      headers["x-goog-api-key"] = key;

      body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      };

    } else if (provider === "claude") {
      headers["x-api-key"] = key;
      headers["anthropic-version"] = "2023-06-01";
      headers["anthropic-dangerous-direct-browser-access"] = "true";

      body = {
        model,
        max_tokens: 8192,
        messages: [{ role: "user", content: prompt }]
      };

    } else {
      headers.Authorization = "Bearer " + key;

      body = {
        model,
        messages: [{ role: "user", content: prompt }]
      };
    }

    if (!url) {
      throw new Error("API endpoint missing hai.");
    }

    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error?.message || "API request failed."
      );
    }

    if (provider === "gemini") {
      return data.candidates?.[0]?.content?.parts
        ?.map(p => p.text || "").join("") || "";
    }

    if (provider === "claude") {
      return data.content
        ?.map(p => p.text || "").join("") || "";
    }

    return data.choices?.[0]?.message?.content || "";
  }
};
