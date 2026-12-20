// Abhyaas main application — multi-provider edition
(() => {
  const $ = id => document.getElementById(id);
  const storage = window.AbhyaasStorage;
  const settings = window.AbhyaasSettings;
  const quizManager = window.AbhyaasQuiz;
  let editingLinkIndex = -1;

  function showTab(tab) {
    ["make", "hist", "revision", "set", "safety"].forEach(name => {
      const section = $("tab-" + name);
      if (section) section.classList.toggle("hide", name !== tab);
    });
    $("quizBox").classList.add("hide");
    quizManager.stop();
    document.querySelectorAll("#mainNavigation [data-tab]").forEach(btn => btn.classList.toggle("active", btn.dataset.tab === tab));
    if (tab === "hist") renderHistory();
    if (tab === "revision") renderRevision();
    if (tab === "make") updateStats();
  }

  function setupDrawer() {
    const nav = $("mainNavigation"), toggle = $("menuToggle"), backdrop = $("drawerBackdrop");
    if (!nav || !toggle || !backdrop) return;
    const close = () => {
      nav.classList.remove("open"); backdrop.classList.remove("visible"); document.body.classList.remove("drawer-open");
      toggle.textContent = "☰"; toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Open menu");
    };
    const open = () => {
      nav.classList.add("open"); backdrop.classList.add("visible"); document.body.classList.add("drawer-open");
      toggle.textContent = "×"; toggle.setAttribute("aria-expanded", "true"); toggle.setAttribute("aria-label", "Close menu");
    };
    toggle.addEventListener("click", () => nav.classList.contains("open") ? close() : open());
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    nav.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => { showTab(button.dataset.tab); close(); }));
    const myLinks = $("jumpMyLinks"); if (myLinks) myLinks.addEventListener("click", () => { $("customLinkName").focus(); });
  }

  function updateStats() {
    const quizzes = storage.getQuizzes();
    if ($("totalQuizzes")) $("totalQuizzes").textContent = quizzes.length;
    if ($("practiceStatus")) $("practiceStatus").textContent = navigator.onLine ? "Ready" : "Offline";
  }

  function populateProviderFields(provider) {
    const all = settings.getAll(); const config = all.providers[provider] || {};
    $("apiKey").value = config.key || "";
    $("model").value = config.model || "";
    $("endpoint").value = config.endpoint || "";
    $("endpointWrap").classList.toggle("hide", provider === "gemini" || provider === "claude");
    $("modelHelp").textContent = provider === "custom" ? "Provider ka exact model ID enter karo." : "Model ID provider ke dashboard/docs se verify karo.";
    $("providerHelp").textContent = provider === "claude" ? "Claude browser access enable karne ke liye app direct-browser header use karta hai. CORS/provider policy ke karan request reject ho sakti hai." : provider === "custom" ? "Custom endpoint OpenAI Chat Completions compatible hona chahiye." : provider === "openai" || provider === "deepseek" ? "Endpoint aur model aap change kar sakte ho. Provider compatibility aur billing provider ke rules par depend karti hai." : "Gemini API key aur model Google AI Studio se manage karo.";
  }

  function setupSettings() {
    const select = $("provider");
    select.value = settings.getProvider(); populateProviderFields(select.value);
    select.addEventListener("change", () => {
      const old = select.dataset.current || settings.getProvider();
      settings.saveProvider(old, $("apiKey").value, $("model").value, $("endpoint").value);
      select.dataset.current = select.value;
      populateProviderFields(select.value);
      const next = settings.getAll().providers[select.value];
      settings.saveProvider(select.value, next.key, next.model, next.endpoint);
    });
    select.dataset.current = select.value;
    $("saveSet").addEventListener("click", () => {
      const ok = settings.saveProvider(select.value, $("apiKey").value, $("model").value, $("endpoint").value);
      $("settingsStatus").textContent = ok ? "Settings saved on this device." : "Save failed. Browser storage check karo.";
      $("settingsStatus").className = ok ? "msg success" : "msg err";
    });
    $("testProvider").addEventListener("click", async () => {
      const provider = select.value;
      const config = { key: $("apiKey").value.trim(), model: $("model").value.trim(), endpoint: $("endpoint").value.trim() };
      if (!settings.saveProvider(provider, config.key, config.model, config.endpoint)) { $("settingsStatus").textContent = "Settings save nahi hui."; return; }
      const button = $("testProvider"); button.disabled = true; $("settingsStatus").textContent = "Connection test chal raha hai (1 small test question)...";
      try { await window.AbhyaasProviders.test(config, provider); $("settingsStatus").textContent = "Connection test successful. Provider ne valid quiz response diya."; $("settingsStatus").className = "msg success"; }
      catch (error) { $("settingsStatus").textContent = "Test failed: " + error.message; $("settingsStatus").className = "msg err"; }
      finally { button.disabled = false; }
    });
  }

  async function generateQuiz() {
    const button = $("gen"), status = $("status");
    const basic = Math.max(0, Number($("nb").value) || 0), medium = Math.max(0, Number($("nm").value) || 0), hard = Math.max(0, Number($("nh").value) || 0), total = basic + medium + hard;
    const files = Array.from($("files").files); const topic = $("topic").value.trim();
    if (!navigator.onLine) { status.className = "msg err"; status.textContent = "Naya quiz banane ke liye internet chahiye."; return; }
    if (!total || total > 100) { status.className = "msg err"; status.textContent = "1 se 100 questions select karo."; return; }
    if (!files.length && !topic) { status.className = "msg err"; status.textContent = "Topic likho ya PDF/photo upload karo."; return; }
    const provider = settings.getProvider(); const config = settings.getCurrent();
    button.disabled = true; status.className = "msg"; status.textContent = "AI quiz bana raha hai...";
    try {
      const exam = localStorage.getItem("abhyaasExam") || "";
      const quiz = await window.AbhyaasProviders.generate({ provider, subject: $("subject").value, topic, exam, total, basic, medium, hard, language: $("lang").value, extra: $("extra").value.trim(), files }, config);
      quiz.id = Date.now(); quiz.subject = $("subject").value; quiz.mins = Number($("mins").value) || 0; quiz.provider = provider;
      const all = storage.getQuizzes(); all.unshift(quiz); storage.saveQuizzes(all.slice(0, 60));
      $("files").value = ""; status.textContent = ""; updateStats(); quizManager.start(quiz);
    } catch (error) { status.className = "msg err"; status.textContent = "Error: " + error.message; }
    finally { button.disabled = false; }
  }

  function renderHistory() {
    const list = $("histList"); list.replaceChildren(); const quizzes = storage.getQuizzes();
    if (!quizzes.length) { list.textContent = "Abhi koi saved quiz nahi hai."; return; }
    quizzes.forEach(quiz => {
      const row = document.createElement("div"); row.className = "hist";
      const info = document.createElement("div"); info.textContent = quiz.title || "Quiz";
      const small = document.createElement("small"); small.textContent = ` ${quiz.subject || ""} • ${quiz.questions.length} Q • ${new Date(quiz.id).toLocaleDateString()} • ${(quiz.provider || "Gemini").toUpperCase()}`; info.append(document.createElement("br"), small);
      const play = document.createElement("button"); play.textContent = "Open"; play.addEventListener("click", () => quizManager.start(quiz));
      const remove = document.createElement("button"); remove.className = "sec"; remove.textContent = "Delete"; remove.addEventListener("click", () => { storage.saveQuizzes(storage.getQuizzes().filter(q => q.id !== quiz.id)); renderHistory(); updateStats(); });
      const actions = document.createElement("div"); actions.append(play, remove); row.append(info, actions); list.append(row);
    });
  }

  function renderRevision() {
    const entries = storage.getRevision(); const wrong = entries.filter(x => x.status === "wrong"), skipped = entries.filter(x => x.status === "skipped");
    $("wrongCount").textContent = wrong.length; $("skippedCount").textContent = skipped.length;
    const fill = (id, items) => { const box = $(id); box.replaceChildren(); if (!items.length) { box.textContent = "No questions here yet."; return; }
      items.slice(-80).reverse().forEach(item => { const details = document.createElement("details"); const summary = document.createElement("summary"); summary.textContent = `${item.quizTitle} — ${item.question}`; const p = document.createElement("p"); p.textContent = `Correct answer: ${item.answer}\n${item.explanation || ""}`; details.append(summary, p); box.append(details); });
    };
    fill("wrongList", wrong); fill("skippedList", skipped);
  }

  function exportBackup() {
    const payload = { version: 2, exportedAt: new Date().toISOString(), quizzes: storage.getQuizzes(), revision: storage.getRevision() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = `abhyaas-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url);
  }
  function setupRestore() {
    $("impBtn").addEventListener("click", () => $("imp").click());
    $("imp").addEventListener("change", async event => { const file = event.target.files[0]; if (!file) return;
      try { const data = JSON.parse(await file.text()); const imported = Array.isArray(data) ? data : data.quizzes; if (!Array.isArray(imported)) throw new Error("Invalid backup");
        const existing = storage.getQuizzes(), ids = new Set(existing.map(q => q.id)); const merged = existing.concat(imported.filter(q => q && q.id && Array.isArray(q.questions) && !ids.has(q.id))); merged.sort((a,b) => b.id-a.id); storage.saveQuizzes(merged.slice(0, 60));
        if (!Array.isArray(data) && Array.isArray(data.revision)) storage.saveRevision(storage.getRevision().concat(data.revision));
        renderHistory(); updateStats(); alert("Backup restore ho gaya!");
      } catch (_) { alert("Backup file valid nahi hai."); } event.target.value = "";
    });
  }

  function setupPersonalLinks() {
    const KEY = "abhyaasCustomLinks", form = $("customLinkForm"), list = $("customLinksList");
    const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
    const safeUrl = value => { try { const u = new URL(value); return ["http:", "https:"].includes(u.protocol) ? u.href : null; } catch (_) { return null; } };
    const render = () => { const links = read(); list.replaceChildren(); if (!links.length) { const p = document.createElement("p"); p.className = "drawer-muted"; p.textContent = "No custom links yet."; list.append(p); return; }
      links.forEach((item, index) => { const row = document.createElement("div"); row.className = "custom-link-row"; const a = document.createElement("a"); a.href = item.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = item.name;
        const actions = document.createElement("span"); actions.className = "link-actions"; const edit = document.createElement("button"); edit.type = "button"; edit.textContent = "Edit"; edit.addEventListener("click", () => { $("customLinkName").value = item.name; $("customLinkUrl").value = item.url; editingLinkIndex = index; $("linkSubmit").value = "Save changes"; $("customLinkName").focus(); });
        const del = document.createElement("button"); del.type = "button"; del.textContent = "Delete"; del.className = "link-delete"; del.addEventListener("click", () => { const next = read(); next.splice(index, 1); localStorage.setItem(KEY, JSON.stringify(next)); render(); }); actions.append(edit, del); row.append(a, actions); list.append(row);
      });
    };
    form.addEventListener("submit", e => { e.preventDefault(); const name = $("customLinkName").value.trim(), url = safeUrl($("customLinkUrl").value.trim()); if (!name || !url) { alert("Valid link name aur http/https URL enter karo."); return; }
      const links = read(); if (editingLinkIndex >= 0 && links[editingLinkIndex]) links[editingLinkIndex] = { name, url }; else links.push({ name, url }); localStorage.setItem(KEY, JSON.stringify(links)); editingLinkIndex = -1; form.reset(); $("linkSubmit").value = "+ Add link"; render();
    }); render();
  }

  function setupTheme() {
    const button = $("themeToggle"); const apply = theme => { document.body.classList.remove("light", "dark"); document.body.classList.add(theme); button.textContent = theme === "dark" ? "☀" : "☾"; button.setAttribute("aria-pressed", String(theme === "dark")); };
    apply(localStorage.getItem("abhyaasTheme") || "light"); button.addEventListener("click", () => { const next = document.body.classList.contains("dark") ? "light" : "dark"; localStorage.setItem("abhyaasTheme", next); apply(next); });
  }
  function setupExamCards() {
    const cards = document.querySelectorAll(".exam-card"), saved = localStorage.getItem("abhyaasExam") || "";
    const select = exam => { cards.forEach(card => { const yes = card.dataset.exam === exam; card.classList.toggle("selected", yes); card.setAttribute("aria-pressed", String(yes)); }); const extra = $("extra"); extra.value = extra.value.replace(/^Exam target:.*$/gm, "").trim(); if (exam) extra.value += (extra.value ? "\n" : "") + "Exam target: " + exam; };
    if (saved) select(saved); cards.forEach(card => card.addEventListener("click", () => { localStorage.setItem("abhyaasExam", card.dataset.exam); select(card.dataset.exam); $("subject").scrollIntoView({ behavior: "smooth", block: "center" }); }));
  }
  function setupNetwork() { const update = () => { $("net").style.display = navigator.onLine ? "none" : "block"; updateStats(); }; addEventListener("online", update); addEventListener("offline", update); update(); }
  function setupServiceWorker() { if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(err => console.warn("Service worker:", err))); }

  function init() {
    setupDrawer(); setupSettings(); setupPersonalLinks(); setupTheme(); setupExamCards(); setupNetwork(); setupRestore(); setupServiceWorker();
    document.querySelectorAll(".exam-card").forEach(() => {});
    $("gen").addEventListener("click", generateQuiz); $("exp").addEventListener("click", exportBackup);
    showTab("make"); updateStats();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
