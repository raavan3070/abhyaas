// Abhyaas Universal AI Provider System
(() => {
  const defaults = {
    gemini: { model: "gemini-2.5-flash", endpoint: "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent" },
    claude: { model: "claude-3-5-haiku-latest", endpoint: "https://api.anthropic.com/v1/messages" },
    deepseek: { model: "deepseek-chat", endpoint: "https://api.deepseek.com/chat/completions" },
    openai: { model: "gpt-4o-mini", endpoint: "https://api.openai.com/v1/chat/completions" },
    custom: { model: "", endpoint: "" }
  };
  const jsonOnly = text => {
    const clean = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const start = clean.indexOf("{"); const end = clean.lastIndexOf("}");
    if (start < 0 || end < start) throw new Error("AI response mein valid JSON nahi mila.");
    return JSON.parse(clean.slice(start, end + 1));
  };
  const fileBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject; reader.readAsDataURL(file);
  });
  function makePrompt(input) {
    return `You are an expert question setter for Indian competitive exams.\nSubject: ${input.subject}\nTopic: ${input.topic || "Infer from the attached study material"}\nExam target: ${input.exam || "Not specified"}\nCreate exactly ${input.total} multiple-choice questions: ${input.basic} basic, ${input.medium} medium, ${input.hard} hard. Each question must have exactly four options and one correct answer. Language: ${input.language}. Keep maths in plain text using /, ^ and sqrt(). Give short correct explanations and useful shortcuts. Double-check calculations. Extra instructions: ${input.extra || "None"}. Use supplied files as source material; create new questions and do not copy text verbatim. Return ONLY JSON: {"title":"string","questions":[{"level":"basic|medium|hard","q":"Question","options":["A","B","C","D"],"answer":0,"explanation":"Explanation"}]}. Answer is a zero-based option index 0-3.`;
  }
  async function requestGemini(config, prompt, files) {
    const parts = [{ text: prompt }];
    for (const file of files) {
      if (!file.type.startsWith("image/") && file.type !== "application/pdf") throw new Error("Gemini supports PDF and image attachments only in this app.");
      parts.unshift({ inline_data: { mime_type: file.type || "application/pdf", data: await fileBase64(file) } });
    }
    const endpoint = (config.endpoint || defaults.gemini.endpoint).replace("{model}", encodeURIComponent(config.model));
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": config.key }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.7 } }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `Gemini request failed (${response.status})`);
    return data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  }
  async function requestClaude(config, prompt, files) {
    const content = [{ type: "text", text: prompt }];
    for (const file of files) {
      const data = await fileBase64(file);
      if (file.type === "application/pdf") content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data } });
      else if (file.type.startsWith("image/")) content.push({ type: "image", source: { type: "base64", media_type: file.type, data } });
      else throw new Error("Claude supports PDF and image attachments only in this app.");
    }
    const response = await fetch(config.endpoint || defaults.claude.endpoint, { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": config.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, body: JSON.stringify({ model: config.model, max_tokens: 8192, temperature: 0.7, messages: [{ role: "user", content }] }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `Claude request failed (${response.status})`);
    return (data?.content || []).map(p => p.text || "").join("");
  }
  async function requestOpenAICompatible(config, prompt, files, provider) {
    if (provider === "deepseek" && files.length) throw new Error("DeepSeek text adapter mein file upload enabled nahi hai. PDF/photo ke liye Gemini ya Claude use karo.");
    const content = [{ type: "text", text: prompt }];
    for (const file of files) {
      if (!file.type.startsWith("image/")) throw new Error("Is provider route mein PDF attachment supported nahi hai. PDF ke liye Gemini ya Claude select karo.");
      const dataUrl = `data:${file.type};base64,${await fileBase64(file)}`;
      content.push({ type: "image_url", image_url: { url: dataUrl } });
    }
    const endpoint = config.endpoint || defaults[provider]?.endpoint || "";
    if (!endpoint) throw new Error("Custom API endpoint enter karo.");
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${config.key}` }, body: JSON.stringify({ model: config.model, messages: [{ role: "user", content: files.length ? content : prompt }], temperature: 0.7 }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `${provider} request failed (${response.status})`);
    return data?.choices?.[0]?.message?.content || "";
  }
  function validateQuiz(quiz, expected) {
    if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length !== expected) throw new Error(`AI ne ${expected} ke bajay ${quiz?.questions?.length || 0} questions diye. Dobara try karo.`);
    quiz.questions.forEach((q, i) => {
      if (typeof q.q !== "string" || !Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(Number(q.answer)) || Number(q.answer) < 0 || Number(q.answer) > 3) throw new Error(`Question ${i + 1} ka format invalid hai.`);
      q.answer = Number(q.answer); q.level = String(q.level || "basic").toLowerCase(); q.explanation = String(q.explanation || "");
    });
    quiz.title = String(quiz.title || "Abhyaas Practice Quiz");
    return quiz;
  }
  async function generate(input, config) {
    if (!config?.key) throw new Error("Selected provider ki API key Settings mein save karo.");
    if (!config?.model) throw new Error("Model name enter karo.");
    const prompt = makePrompt(input); const files = input.files || []; let raw = "";
    if (input.provider === "gemini") raw = await requestGemini(config, prompt, files);
    else if (input.provider === "claude") raw = await requestClaude(config, prompt, files);
    else raw = await requestOpenAICompatible(config, prompt, files, input.provider);
    if (!raw) throw new Error("AI se empty response mila.");
    return validateQuiz(jsonOnly(raw), input.total);
  }
  async function test(config, provider) {
    const result = await generate({ provider, subject: "General Knowledge", topic: "India", exam: "", total: 1, basic: 1, medium: 0, hard: 0, language: "English", extra: "Return one simple factual question." , files: [] }, config);
    return result.questions.length === 1;
  }
  window.AbhyaasProviders = { generate, test, defaults };
})();
