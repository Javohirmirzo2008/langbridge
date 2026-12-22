(() => {
  let telegram = window.Telegram?.WebApp;
  let initData = telegram?.initData || new URLSearchParams(location.hash.slice(1)).get("tgWebAppData");

  const form = document.getElementById("application-form");
  const entry = document.getElementById("telegram-entry");
  const apiOrigin = document.querySelector('meta[name="langbridge-api"]')?.content || "";
  function showApplication() {
    document.body.classList.toggle("in-app", Boolean(initData));
    entry.hidden = Boolean(initData);
    form.hidden = !entry.hidden;
  }
  showApplication();
  const courseSelect = document.getElementById("course-select");
  const submitButton = document.getElementById("submit-button");
  const status = document.getElementById("status-message");
  const successCard = document.getElementById("success-card");
  let language = "uz";

  const courseIds = ["it", "english", "math", "russian", "history", "biology"];
  const icons = {
    it: "M3 5h18v13H3zM8 21h8M9 9l-3 2.5L9 14m6-5 3 2.5-3 2.5",
    english: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z",
    math: "M3 6h7M6.5 2.5v7M14 6h7M4 15l5 5m0-5-5 5m10-4h7m-7 4h7",
    russian: "M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2Zm0 0v14M5 8l4 1m6 0 4-1M5 12l4 1m6 0 4-1",
    history: "M2 8l10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M3 19h18M2 22h20",
    biology: "M5 18C-1 4 14 7 20 2c3 14-4 21-15 16Zm-3 4 13-13m-6 6v-4m1 3h5",
  };
  const words = {
    uz: {
      title: "O‘qishga ariza", welcome: "Langbridge o‘quv markazi",
      intro: "Kursni tanlang va ariza qoldiring. Administratorlar 24 soat ichida siz bilan bog‘lanishadi.",
      formTitle: "Ariza ma’lumotlari", formHint: "Barcha maydonlarni to‘ldiring",
      firstName: "Ism", lastName: "Familiya", age: "Yosh", gender: "Jins",
      choose: "Tanlang", male: "Erkak", female: "Ayol", course: "Kurs",
      courseChoose: "Kursni tanlang", phone: "Telefon raqami",
      privacy: "Ma’lumotlar faqat arizangiz bo‘yicha bog‘lanish uchun ishlatiladi.",
      submit: "Arizani yuborish", successTitle: "Arizangiz yuborildi!",
      successText: "Administratorlar 24 soat ichida siz bilan bog‘lanishadi.", close: "Yopish",
      available: "Kurslarimiz", open: "Telegramda ochish",
      required: "Barcha maydonlarni to‘ldiring.", telegram: "Ariza berish uchun Telegramda botni oching va «Ariza / Apply» tugmasini bosing.",
      courses: { it: "IT Web Coder", english: "Ingliz tili", math: "Matematika", russian: "Rus tili", history: "Tarix", biology: "Biologiya" },
    },
    ru: {
      title: "Заявка на обучение", welcome: "Учебный центр Langbridge",
      intro: "Выберите курс и оставьте заявку. Администраторы свяжутся с вами в течение 24 часов.",
      formTitle: "Данные заявки", formHint: "Заполните все поля",
      firstName: "Имя", lastName: "Фамилия", age: "Возраст", gender: "Пол",
      choose: "Выберите", male: "Мужской", female: "Женский", course: "Курс",
      courseChoose: "Выберите курс", phone: "Номер телефона",
      privacy: "Данные используются только для связи по вашей заявке.",
      submit: "Отправить заявку", successTitle: "Заявка отправлена!",
      successText: "Администраторы свяжутся с вами в течение 24 часов.", close: "Закрыть",
      available: "Наши курсы", open: "Открыть в Telegram",
      required: "Заполните все поля.", telegram: "Чтобы подать заявку, откройте бота в Telegram и нажмите «Ariza / Apply».",
      courses: { it: "IT Web Coder", english: "Английский язык", math: "Математика", russian: "Русский язык", history: "История", biology: "Биология" },
    },
    en: {
      title: "Course application", welcome: "Langbridge Learning Center",
      intro: "Choose a course and apply. Our administrators will contact you within 24 hours.",
      formTitle: "Application details", formHint: "Please complete every field",
      firstName: "First name", lastName: "Last name", age: "Age", gender: "Gender",
      choose: "Choose", male: "Male", female: "Female", course: "Course",
      courseChoose: "Choose a course", phone: "Phone number",
      privacy: "Your details will only be used to contact you about this application.",
      submit: "Submit application", successTitle: "Application sent!",
      successText: "Our administrators will contact you within 24 hours.", close: "Close",
      available: "Our courses", open: "Open in Telegram",
      required: "Please complete every field.", telegram: "To apply, open the bot in Telegram and tap “Ariza / Apply”.",
      courses: { it: "IT Web Coder", english: "English", math: "Mathematics", russian: "Russian", history: "History", biology: "Biology" },
    },
  };

  function renderLanguage() {
    const copy = words[language];
    document.documentElement.lang = language;
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const key = element.dataset.i18n;
      if (copy[key]) element.textContent = copy[key];
    });
    const selectedCourse = courseSelect.value;
    courseSelect.innerHTML = `<option value="">${copy.courseChoose}</option>` + courseIds
      .map((course) => `<option value="${course}">${copy.courses[course]}</option>`).join("");
    courseSelect.value = selectedCourse;
    if (!entry.hidden) {
      document.getElementById("course-list").replaceChildren(...courseIds.map((id) => {
        const item = document.createElement("li");
        item.innerHTML = `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]}"/></svg>`;
        item.append(copy.courses[id]);
        return item;
      }));
    }
    document.querySelectorAll("[data-language]").forEach((button) => {
      button.classList.toggle("active", button.dataset.language === language);
      button.setAttribute("aria-pressed", String(button.dataset.language === language));
    });
  }

  document.querySelectorAll("[data-language]").forEach((button) => {
    button.addEventListener("click", () => {
      language = button.dataset.language;
      renderLanguage();
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";
    if (!form.reportValidity()) return;
    if (!initData) {
      status.textContent = words[language].telegram;
      return;
    }

    const values = Object.fromEntries(new FormData(form).entries());
    values.language = language;
    submitButton.disabled = true;
    submitButton.querySelector("span").textContent = language === "ru" ? "Отправка…" : language === "en" ? "Sending…" : "Yuborilmoqda…";
    try {
      const response = await fetch(apiOrigin + "/api/apply", {
        redirect: "error",
        method: "POST",
        headers: {
          Authorization: `tma ${initData}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "So‘rovni yuborib bo‘lmadi.");
      form.hidden = true;
      successCard.hidden = false;
      telegram?.HapticFeedback?.notificationOccurred("success");
    } catch (error) {
      status.textContent = error.message;
      telegram?.HapticFeedback?.notificationOccurred("error");
      submitButton.disabled = false;
      renderLanguage();
    }
  });

  document.getElementById("close-button").addEventListener("click", () => {
    if (telegram) telegram.close();
    else window.close();
  });
  renderLanguage();
  function connectTelegram() {
    telegram = window.Telegram?.WebApp;
    if (!telegram) return;
    if (!initData && telegram.initData) {
      initData = telegram.initData;
      showApplication();
    }
    telegram.ready();
    telegram.expand();
    if (telegram.isVersionAtLeast?.("6.9")) telegram.setHeaderColor("#ffc321");
    if (telegram.isVersionAtLeast?.("6.1")) telegram.setBackgroundColor("#faf8f1");
  }
  window.addEventListener("load", () => {
    if (telegram) return connectTelegram();
    if (!initData && !location.hash.includes("tgWebApp")) return;
    const sdk = document.createElement("script");
    sdk.src = "https://telegram.org/js/telegram-web-app.js?65";
    sdk.onload = connectTelegram;
    document.head.append(sdk);
  }, { once: true });
})();
