
// Abhyaas - Quiz Management

window.AbhyaasQuiz = {
  current: null,
  timerId: null,
  submitted: false,

  $(id) {
    return document.getElementById(id);
  },

  start(quiz) {
    this.current = quiz;
    this.submitted = false;

    ["make", "hist", "set"].forEach(tab => {
      this.$("tab-" + tab).classList.add("hide");
    });

    this.$("quizBox").classList.remove("hide");
    this.$("quizTitle").textContent =
      (quiz.title || "Quiz") + " — " +
      quiz.questions.length + " questions";

    this.$("result").textContent = "";
    this.$("retry").classList.add("hide");
    this.$("submit").classList.remove("hide");

    const box = this.$("qs");
    box.innerHTML = "";

    quiz.questions.forEach((item, index) => {
      const question = document.createElement("div");
      question.className = "q";

      const title = document.createElement("div");
      title.className = "t";
      title.textContent = (index + 1) + ". " + item.q;

      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = item.level || "";

      title.appendChild(badge);
      question.appendChild(title);

      item.options.forEach((option, optionIndex) => {
        const label = document.createElement("label");
        label.className = "opt";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "q" + index;
        radio.value = optionIndex;

        label.appendChild(radio);
        label.appendChild(
          document.createTextNode(
            String.fromCharCode(65 + optionIndex) +
            ") " + option
          )
        );

        question.appendChild(label);
      });

      const explanation = document.createElement("div");
      explanation.className = "exp hide";
      explanation.id = "ex" + index;

      question.appendChild(explanation);
      box.appendChild(question);
    });

    this.$("submit").onclick = () => this.grade();
    this.$("retry").onclick = () => this.start(this.current);

    window.scrollTo(0, 0);
    this.startTimer(quiz.mins || 0);
  },

  startTimer(minutes) {
    clearInterval(this.timerId);

    const timer = this.$("timer");

    if (!minutes) {
      timer.style.display = "none";
      return;
    }

    let remaining = minutes * 60;
    timer.style.display = "block";

    const tick = () => {
      const min = String(
        Math.floor(remaining / 60)
      ).padStart(2, "0");

      const sec = String(
        remaining % 60
      ).padStart(2, "0");

      timer.textContent = "⏱ " + min + ":" + sec;

      if (remaining <= 0) {
        clearInterval(this.timerId);

        if (!this.submitted) {
          this.grade();
        }
      }

      remaining--;
    };

    tick();
    this.timerId = setInterval(tick, 1000);
  },

  grade() {
    if (!this.current || this.submitted) return;

    this.submitted = true;
    clearInterval(this.timerId);

    let score = 0;
    let wrong = 0;
    let skipped = 0;
    const wrongQuestions = [];
    const skippedQuestions = [];

    this.current.questions.forEach((item, index) => {
      const selected = document.querySelector(
        `input[name="q${index}"]:checked`
      );

      const radios = document.querySelectorAll(
        `input[name="q${index}"]`
      );

      radios.forEach(radio => {
        radio.disabled = true;
      });

      const answer = Number(item.answer);

      if (radios[answer]) {
        radios[answer].parentElement.classList.add("ok");
      }

      if (selected) {
  if (Number(selected.value) === answer) {
    score++;
  } else {
    wrong++;
    selected.parentElement.classList.add("bad");

    wrongQuestions.push({
      quizId: this.current.id,
      questionIndex: index,
      question: item,
      quizTitle: this.current.title,
      subject: this.current.subject,
      revised: false
    });
  }
} else {
  skipped++;

  skippedQuestions.push({
    quizId: this.current.id,
    questionIndex: index,
    question: item,
    quizTitle: this.current.title,
    subject: this.current.subject,
    revised: false
  });
      }

      const explanation = this.$("ex" + index);
      explanation.classList.remove("hide");

      explanation.textContent =
        "Answer: " +
        String.fromCharCode(65 + answer) +
        "\n" +
        (item.explanation || "");
    });

    const total = this.current.questions.length;
    // SAVE WRONG AND SKIPPED QUESTIONS
const oldWrong = window.AbhyaasStorage.get(
  "abhyaasWrongQuestions", []
);

const oldSkipped = window.AbhyaasStorage.get(
  "abhyaasSkippedQuestions", []
);

const mergeQuestions = (oldList, newList) => {
  const updated = oldList.filter(old =>
    !newList.some(item =>
      item.quizId === old.quizId &&
      item.questionIndex === old.questionIndex
    )
  );

  return [...updated, ...newList];
};

window.AbhyaasStorage.set(
  "abhyaasWrongQuestions",
  mergeQuestions(oldWrong, wrongQuestions)
);

window.AbhyaasStorage.set(
  "abhyaasSkippedQuestions",
  mergeQuestions(oldSkipped, skippedQuestions)
);
    this.$("result").textContent =
      `Score: ${score}/${total}  ` +
      `(✅ ${score}  ❌ ${wrong}  ⏭ ${skipped})`;

    this.$("submit").classList.add("hide");
    this.$("retry").classList.remove("hide");

    window.scrollTo(0, 0);
  },

  stop() {
    clearInterval(this.timerId);
  },
  // REVISION MANAGEMENT
  getRevisionQuestions(type) {
    const key = type === "wrong"
      ? "abhyaasWrongQuestions"
      : "abhyaasSkippedQuestions";

    return window.AbhyaasStorage.get(key, [])
      .filter(item => !item.revised);
  },

  markRevised(type, quizId, questionIndex) {
    const key = type === "wrong"
      ? "abhyaasWrongQuestions"
      : "abhyaasSkippedQuestions";

    const questions = window.AbhyaasStorage.get(key, []);

    const updated = questions.map(item => {
      if (
        item.quizId === quizId &&
        item.questionIndex === questionIndex
      ) {
        return { ...item, revised: true };
      }

      return item;
    });

    return window.AbhyaasStorage.set(key, updated);
  },
  getCurrent() {
    return this.current;
  }
};

