(() => {
  const telegram = window.Telegram?.WebApp;
  telegram?.ready();
  telegram?.expand();

  const form = document.getElementById("application-form");
  const entry = document.getElementById("telegram-entry");
  const apiOrigin = document.querySelector('meta[name="langbridge-api"]')?.content || "";
  entry.hidden = Boolean(telegram?.initData);
  form.hidden = !entry.hidden;
  const courseSelect = document.getElementById("course-select");
  const submitButton = document.getElementById("submit-button");
  const status = document.getElementById("status-message");
  const successCard = document.getElementById("success-card");
  let language = "uz";

  const courseIds = ["it", "english", "math", "russian", "history", "biology"];
  const words = {
    uz: {
      title: "O‘qishga ariza", welcome: "Kelajagingiz uchun ilk qadam",
      intro: "Ma’lumotlaringizni kiriting. Administratorlar 24 soat ichida siz bilan bog‘lanishadi.",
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
      title: "Заявка на обучение", welcome: "Первый шаг к вашему будущему",
      intro: "Заполните данные. Администраторы свяжутся с вами в течение 24 часов.",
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
      title: "Course application", welcome: "Take the first step toward your future",
      intro: "Enter your details. Our administrators will contact you within 24 hours.",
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
        item.textContent = copy.courses[id];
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
    if (!telegram?.initData) {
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
          Authorization: `tma ${telegram.initData}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "So‘rovni yuborib bo‘lmadi.");
      form.hidden = true;
      successCard.hidden = false;
      telegram.HapticFeedback?.notificationOccurred("success");
    } catch (error) {
      status.textContent = error.message;
      telegram.HapticFeedback?.notificationOccurred("error");
      submitButton.disabled = false;
      renderLanguage();
    }
  });

  document.getElementById("close-button").addEventListener("click", () => telegram?.close());
  renderLanguage();
})();
