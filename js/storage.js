// Abhyaas - Local Storage Management

window.AbhyaasStorage = {
  get(key, fallback = null) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error("Storage read error:", error);
      return fallback;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Storage save error:", error);
      return false;
    }
  },

  getQuizzes() {
    return this.get("quizzes", []);
  },

  saveQuizzes(quizzes) {
    return this.set("quizzes", quizzes);
  },

  getSettings() {
    return {
      apiKey: this.get("gkey", ""),
      model: this.get("gmodel", "gemini-2.5-flash")
    };
  }
};
