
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

    ["make", "hist", "revision", "set", "safety"].forEach(tab => {
      const section = this.$("tab-" + tab);
      if (section) section.classList.add("hide");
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
    const revisionItems = [];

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
          revisionItems.push({ quizId: this.current.id, quizTitle: this.current.title || "Quiz", question: item.q, answer: item.options[answer], explanation: item.explanation || "", status: "wrong", createdAt: Date.now() });
        }
      } else {
        skipped++;
        revisionItems.push({ quizId: this.current.id, quizTitle: this.current.title || "Quiz", question: item.q, answer: item.options[answer], explanation: item.explanation || "", status: "skipped", createdAt: Date.now() });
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
    if (window.AbhyaasStorage && revisionItems.length) {
      const oldItems = window.AbhyaasStorage.getRevision();
      window.AbhyaasStorage.saveRevision(oldItems.concat(revisionItems).slice(-500));
    }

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

  getCurrent() {
    return this.current;
  }
};

