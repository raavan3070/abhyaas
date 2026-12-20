// Abhyaas local storage layer
(() => {
  const QUIZZES_KEY = "abhyaasQuizzes";
  const REVISION_KEY = "abhyaasRevision";
  const read = (key, fallback) => {
    try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value ?? fallback; }
    catch (_) { return fallback; }
  };
  window.AbhyaasStorage = {
    getQuizzes() { const value = read(QUIZZES_KEY, []); return Array.isArray(value) ? value : []; },
    saveQuizzes(value) { try { localStorage.setItem(QUIZZES_KEY, JSON.stringify(value)); return true; } catch (_) { return false; } },
    getRevision() { const value = read(REVISION_KEY, []); return Array.isArray(value) ? value : []; },
    saveRevision(value) { try { localStorage.setItem(REVISION_KEY, JSON.stringify(value)); return true; } catch (_) { return false; } }
  };
})();
