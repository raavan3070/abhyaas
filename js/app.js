
 // Abhyaas - Main Application

(() => {
  const $ = id => document.getElementById(id);

  const storage = window.AbhyaasStorage;
  const settings = window.AbhyaasSettings;
  const quizManager = window.AbhyaasQuiz;

  function showTab(tab) {
  const tabs = ["make", "hist", "revision", "set", "safety"];

  tabs.forEach(name => {
    const section = $("tab-" + name);
    if (section) {
      section.classList.toggle("hide", name !== tab);
    }
  });

  $("quizBox").classList.add("hide");
  quizManager.stop();

  if (tab === "hist") renderHistory();
  if (tab === "revision") renderRevision();
  }

  function setupTabs() {
    document.querySelectorAll(".tabs button").forEach(button => {
      button.addEventListener("click", () => {
        showTab(button.dataset.tab);
      });
    });
  }

  // SETTINGS
  function setupSettings() {
    const provider = $("provider");

    function loadSettings() {
      $("apiKey").value = settings.getApiKey();
      $("model").value = settings.getModel();
      $("endpoint").value = settings.getEndpoint();
      $("endpointWrap").classList.toggle(
        "hide", provider.value === "gemini"
      );
    }

    provider.value = settings.getProvider();
    loadSettings();

    provider.addEventListener("change", () => {
      const p = provider.value;
      const defaults = window.AbhyaasProviders.getDefaults(p);

      $("apiKey").value = "";
      $("model").value = defaults.model;
      $("endpoint").value = defaults.endpoint;
      $("endpointWrap").classList.toggle("hide", p === "gemini");
      $("settingsStatus").textContent = "";
    });

    $("saveSet").addEventListener("click", () => {
      const saved = settings.save(
        $("apiKey").value,
        $("model").value,
        provider.value,
        $("endpoint").value
      );

      $("settingsStatus").textContent = saved
        ? "Settings saved successfully!"
        : "Settings save nahi hui.";
    });
       // TEST AI PROVIDER CONNECTION
    $("testProvider").addEventListener("click", async () => {
      const status = $("settingsStatus");
      const button = $("testProvider");

      const key = $("apiKey").value.trim();
      const model = $("model").value.trim();
      const endpoint = $("endpoint").value.trim();

      if (!key || !model) {
        status.textContent = "API key aur Model ID required hain.";
        return;
      }

      button.disabled = true;
      status.textContent = "Testing connection...";

      try {
        const result = await window.AbhyaasProviders.generate(
          provider.value,
          key,
          model,
          'Return only this JSON: {"status":"connected"}',
          endpoint
        );

        if (!result) {
          throw new Error("Empty response received.");
        }

        status.textContent = "Connection successful!";
      } catch (error) {
        status.textContent = "Connection failed: " + error.message;
      } finally {
        button.disabled = false;
      }
    });
  }


  // FILE CONVERSION
  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        resolve(reader.result.split(",")[1]);
      };

      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function parseJSON(text) {
    const cleaned = text.trim()
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/, "")
      .trim();

    return JSON.parse(cleaned);
  }

  // AI QUIZ GENERATION
  async function generateQuiz() {
    const button = $("gen");
    const status = $("status");
    const key = settings.getApiKey();
    const model = settings.getModel();

    if (!key) {
      showTab("set");
      status.textContent = "Pehle selected AI provider ki API key save karo.";
      return;
    }

    if (!navigator.onLine) {
      status.className = "msg err";
      status.textContent = "Naya quiz banane ke liye internet chahiye.";
      return;
    }

    const basic = Number($("nb").value) || 0;
    const medium = Number($("nm").value) || 0;
    const hard = Number($("nh").value) || 0;
    const total = basic + medium + hard;

    if (total < 1) {
      status.textContent = "Kam se kam 1 question select karo.";
      return;
    }

    if (total > 100) {
      status.textContent = "Ek quiz mein maximum 100 questions rakho.";
      return;
    }

    const files = Array.from($("files").files);
    const topic = $("topic").value.trim();

    if (!files.length && !topic) {
      status.textContent = "Topic likho ya PDF/photo upload karo.";
      return;
    }

    button.disabled = true;
    status.className = "msg";
    status.textContent = "Quiz ban raha hai... thoda wait karo.";

    try {
      const parts = [];

      for (const file of files) {
        parts.push({
          inline_data: {
            mime_type: file.type || "application/pdf",
            data: await fileToBase64(file)
          }
        });
      }

      const prompt = `
You are an expert exam-prep question setter for Indian competitive exams.

Subject: ${$("subject").value}
Topic: ${topic || "(infer from attached material)"}

${files.length
  ? "Use the attached study material to create NEW questions of the same type and pattern. Do not copy questions verbatim."
  : "Create questions from the given topic."}

Create exactly ${total} multiple-choice questions:
${basic} basic, ${medium} medium, ${hard} hard.

Each question must have exactly 4 options and exactly one correct answer.
Language: ${$("lang").value}
Keep maths in plain text using /, ^ and sqrt().
Give short, correct explanations and show useful shortcuts where possible.
Double-check all calculations and answers.

Extra instructions: ${$("extra").value || "None"}

Return ONLY valid JSON in this format:
{
  "title": "string",
  "questions": [
    {
      "level": "basic",
      "q": "Question",
      "options": ["A", "B", "C", "D"],
      "answer": 0,
      "explanation": "Explanation"
    }
  ]
}

The answer must be a zero-based option index from 0 to 3.
`;

            parts.push({ text: prompt });

      const responseText =
        await window.AbhyaasProviders.generate(
          settings.getProvider(),
          key,
          model,
          prompt,
          settings.getEndpoint()
        );

      if (!responseText) {
        throw new Error("AI se empty response mila. Dobara try karo.");
      }

      const quiz = parseJSON(responseText);

      const quiz = parseJSON(responseText);

      if (!Array.isArray(quiz.questions) || !quiz.questions.length) {
        throw new Error("Valid questions nahi mile.");
      }

      quiz.questions.forEach(question => {
        if (
          typeof question.q !== "string" ||
          !Array.isArray(question.options) ||
          question.options.length !== 4 ||
          !Number.isInteger(question.answer) ||
          question.answer < 0 ||
          question.answer > 3
        ) {
          throw new Error("AI ne invalid question format diya.");
        }
      });

      quiz.id = Date.now();
      quiz.subject = $("subject").value;
      quiz.mins = Number($("mins").value) || 0;

      const allQuizzes = storage.getQuizzes();
      allQuizzes.unshift(quiz);
      storage.saveQuizzes(allQuizzes.slice(0, 30));

      status.textContent = "";
      $("files").value = "";

      quizManager.start(quiz);

    } catch (error) {
      status.className = "msg err";
      status.textContent = "Error: " + error.message;

    } finally {
      button.disabled = false;
    }
  }

  // REVISION DASHBOARD
function renderRevision() {
  const wrong = quizManager.getRevisionQuestions("wrong");
  const skipped = quizManager.getRevisionQuestions("skipped");

  $("wrongCount").textContent = wrong.length;
  $("skippedCount").textContent = skipped.length;

  renderRevisionList("wrong", wrong, "wrongList");
  renderRevisionList("skipped", skipped, "skippedList");
}

function renderRevisionList(type, questions, listId) {
  const list = $(listId);
  list.innerHTML = "";

  if (!questions.length) {
    list.textContent = "Abhi koi pending question nahi hai.";
    return;
  }

  questions.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "hist";

    const info = document.createElement("div");
    info.textContent = (index + 1) + ". " + item.question.q;

    const source = document.createElement("small");
    source.textContent = item.quizTitle || "Quiz";

    info.appendChild(document.createElement("br"));
    info.appendChild(source);
const details = document.createElement("details");

const summary = document.createElement("summary");
summary.textContent = "Show Answer & Explanation";

const answer = document.createElement("p");
const correct = Number(item.question.answer);

answer.textContent =
  "Correct Answer: " +
  String.fromCharCode(65 + correct) + ") " +
  (item.question.options[correct] || "");

const explanation = document.createElement("p");
explanation.textContent =
  "Explanation: " +
  (item.question.explanation || "Not available.");

details.append(summary, answer, explanation);
info.appendChild(details);
    const revised = document.createElement("button");
    revised.className = "sec";
    revised.textContent = "✓ Mark Revised";

    revised.addEventListener("click", () => {
      quizManager.markRevised(
        type,
        item.quizId,
        item.questionIndex
      );

      renderRevision();
    });

    row.append(info, revised);
    list.appendChild(row);
  });
}
  // SAVED QUIZZES
  function renderHistory() {
    const list = $("histList");
    list.innerHTML = "";

    const quizzes = storage.getQuizzes();

    if (!quizzes.length) {
      list.textContent = "Abhi koi saved quiz nahi hai.";
      return;
    }

    quizzes.forEach(quiz => {
      const row = document.createElement("div");
      row.className = "hist";

      const info = document.createElement("div");
      info.textContent = quiz.title || "Quiz";

      const small = document.createElement("small");
      small.textContent =
        " " + (quiz.subject || "") +
        " • " + quiz.questions.length +
        " Q • " +
        new Date(quiz.id).toLocaleDateString();

      info.appendChild(document.createElement("br"));
      info.appendChild(small);

      const play = document.createElement("button");
      play.textContent = "Khelo";
      play.addEventListener("click", () => quizManager.start(quiz));

      const bookmark = document.createElement("button");
      bookmark.className = "sec";
      bookmark.textContent = quiz.bookmarked ? "★ Saved" : "☆ Bookmark";

      bookmark.addEventListener("click", () => {
        const updated = storage.getQuizzes().map(item => {
          if (item.id === quiz.id) {
            return {
              ...item,
              bookmarked: !item.bookmarked
            };
          }
          return item;
        });

        storage.saveQuizzes(updated);
        renderHistory();
      });

      const remove = document.createElement("button");
      remove.className = "sec";
      remove.textContent = "Delete";

      remove.addEventListener("click", () => {
        const updated = storage.getQuizzes()
          .filter(item => item.id !== quiz.id);

        storage.saveQuizzes(updated);
        renderHistory();
      });

      const actions = document.createElement("div");
      actions.append(play, " ", bookmark, " ", remove);

      row.append(info, actions);
      list.appendChild(row);
    });
  }


  // BACKUP DOWNLOAD
  function exportBackup() {
    const quizzes = storage.getQuizzes();

    const blob = new Blob(
      [JSON.stringify(quizzes, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      "abhyaas-backup-" +
      new Date().toISOString().slice(0, 10) +
      ".json";

    link.click();
    URL.revokeObjectURL(url);
  }

  // BACKUP RESTORE
  function setupRestore() {
    $("impBtn").addEventListener("click", () => $("imp").click());

    $("imp").addEventListener("change", async event => {
      const file = event.target.files[0];
      if (!file) return;

      try {
        const imported = JSON.parse(await file.text());

        if (!Array.isArray(imported)) {
          throw new Error("Invalid backup");
        }

        const valid = imported.filter(item =>
          item &&
          item.id &&
          Array.isArray(item.questions)
        );

        const existing = storage.getQuizzes();
        const ids = new Set(existing.map(item => item.id));

        const merged = existing.concat(
          valid.filter(item => !ids.has(item.id))
        );

        merged.sort((a, b) => b.id - a.id);
        storage.saveQuizzes(merged.slice(0, 60));

        renderHistory();
        alert("Backup restore ho gaya!");

      } catch (error) {
        alert("Backup file valid nahi hai.");
      }

      event.target.value = "";
    });
  }

  // INTERNET STATUS
  function setupNetworkStatus() {
    const update = () => {
      $("net").style.display =
        navigator.onLine ? "none" : "block";
    };

    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
  }

  // SERVICE WORKER
  function setupServiceWorker() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("sw.js")
          .catch(error => console.error("SW error:", error));
      });
    }
  }

  // APP START
  function init() {
    setupTabs();
    setupSettings();
   showTab("make");

    $("gen").addEventListener("click", generateQuiz);
    $("exp").addEventListener("click", exportBackup);

    setupRestore();
    setupNetworkStatus();
    setupServiceWorker();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

// Abhyaas Mobile Menu
document.addEventListener("DOMContentLoaded", () => {
  const menuToggle = document.getElementById("menuToggle");
  const navigation = document.getElementById("mainNavigation");

  if (!menuToggle || !navigation) return;

  menuToggle.addEventListener("click", () => {
    const isOpen = navigation.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.textContent = isOpen ? "✕" : "☰";
  });

  navigation.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      navigation.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.textContent = "☰";
    });
  });
});
// Abhyaas Dashboard Statistics
document.addEventListener("DOMContentLoaded", () => {
  const totalElement = document.getElementById("totalQuizzes");

  if (!totalElement || !window.AbhyaasStorage) return;

  const quizzes = window.AbhyaasStorage.getQuizzes();
  totalElement.textContent = quizzes.length;
});

// Abhyaas Theme Toggle
document.addEventListener("DOMContentLoaded", () => {
  const themeButton = document.getElementById("themeToggle");

  if (!themeButton) return;

  const savedTheme = localStorage.getItem("abhyaasTheme") || "light";

  function applyTheme(theme) {
    document.body.classList.remove("light", "dark");
    document.body.classList.add(theme);

    themeButton.textContent = theme === "dark" ? "☀️" : "🌙";
    themeButton.setAttribute("aria-pressed", String(theme === "dark"));
  }

  applyTheme(savedTheme);

  themeButton.addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("dark")
      ? "light"
      : "dark";

    localStorage.setItem("abhyaasTheme", nextTheme);
    applyTheme(nextTheme);
  });
});
// Abhyaas Exam Selection
document.addEventListener("DOMContentLoaded", () => {
  const examCards = document.querySelectorAll(".exam-card");
  const subjectSelect = document.getElementById("subject");
  const extraInput = document.getElementById("extra");

  const savedExam = localStorage.getItem("abhyaasExam") || "";

  function selectExam(exam) {
    examCards.forEach(card => {
      const selected = card.dataset.exam === exam;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });

    if (exam && extraInput) {
      extraInput.value = extraInput.value
        .replace(/^Exam target:.*$/gm, "")
        .trim();

      extraInput.value +=
        (extraInput.value ? "\n" : "") + "Exam target: " + exam;
    }
  }

  if (savedExam) selectExam(savedExam);

  examCards.forEach(card => {
    card.addEventListener("click", () => {
      const exam = card.dataset.exam;
      localStorage.setItem("abhyaasExam", exam);
      selectExam(exam);

      if (subjectSelect) {
        subjectSelect.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      }
    });
  });
});
