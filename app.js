(() => {
  const main = document.getElementById("main-content");
  const nav = document.getElementById("bottom-nav");
  const apiOrigin = document.querySelector('meta[name="langbridge-api"]')?.content || "";
  const refresh = document.getElementById("refresh-button");
  refresh.hidden = true;
  let initData = "";
  const modalRoot = document.getElementById("modal-root");
  const toast = document.getElementById("toast");
  const state = { data: null, tab: "overview", query: "", period: "day", reportDate: "" };
  let reportRequest = 0;
  let bootstrapRequest = 0;
  let midnightTimer;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  async function api(path, body) {
    const isFormData = body instanceof FormData;
    // Only time out reads. A timed-out submission might already have been saved.
    const controller = body === undefined ? new AbortController() : null;
    const timer = controller && setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(apiOrigin + path, {
        redirect: "error",
        method: body === undefined ? "GET" : "POST",
        headers: {
          Authorization: `tma ${initData}`,
          ...(body === undefined || isFormData ? {} : { "Content-Type": "application/json" }),
        },
        cache: "no-store",
        signal: controller?.signal,
        body: body === undefined ? undefined : (isFormData ? body : JSON.stringify(body)),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "So‘rovni bajarib bo‘lmadi.");
      return payload;
    } catch (error) {
      if (controller && (controller.signal.aborted || error instanceof TypeError || error instanceof SyntaxError)) {
        throw new Error("Server bilan aloqa uzildi. Internetni tekshirib, qayta urinib ko‘ring.");
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function localDateTime(value, includeYear = false) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("uz-UZ", {
      timeZone: "Asia/Tashkent",
      day: "2-digit",
      month: "short",
      ...(includeYear ? { year: "numeric" } : {}),
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  function localDateOnly(value) {
    if (!value) return "";
    return new Intl.DateTimeFormat("uz-UZ", {
      timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", year: "numeric",
    }).format(new Date(value));
  }

  function courseName(course) {
    return state.data?.courses.find((item) => item.id === course)?.name || course || "—";
  }

  function contactStatus(status) {
    return ({ pending: ["Aloqa kutilmoqda", "wait"], no: ["Bog‘lanilmadi", "bad"], yes: ["Bog‘lanildi", "good"] })[status] || ["Noma’lum", ""];
  }

  function attendanceStatus(status) {
    return ({ pending: ["Kelish javobi kutilmoqda", "wait"], yes: ["Keladi", "good"], no: ["Kelmaydi", "bad"] })[status] || ["Noma’lum", ""];
  }

  function pill([label, kind]) {
    return `<span class="status-pill ${kind}">${escapeHtml(label)}</span>`;
  }

  function statCard(label, value, icon, kind = "") {
    return `<article class="stat-card ${kind}"><div class="stat-top"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-icon" aria-hidden="true">${icon}</span></div><div class="stat-value">${Number(value || 0)}</div></article>`;
  }

  function applicationCard(application) {
    const contact = contactStatus(application.contact_status);
    const attendance = attendanceStatus(application.attendance_status);
    const expected = application.expected_at
      ? `<p class="detail-line">Kelish vaqti: ${escapeHtml(localDateTime(application.expected_at, true))} (Toshkent)</p>`
      : "";
    const phone = `<p class="detail-line">Tel: ${escapeHtml(application.phone)}</p>`;
    const profile = Number(application.telegram_id) > 0
      ? `<a class="button secondary small" href="tg://user?id=${Number(application.telegram_id)}">Telegram profil</a>`
      : "";
    let actions = "";
    if (state.data.admin.canManageApplications) {
      if (application.contact_status !== "yes") {
        actions += `<button class="button small" data-contact="yes" data-id="${Number(application.id)}">Bog‘lanildi</button>`;
        actions += `<button class="button secondary small" data-contact="no" data-id="${Number(application.id)}">Hali yo‘q</button>`;
      }
      if (application.contact_status === "yes" && application.attendance_status !== "yes") {
        actions += `<button class="button success small" data-attendance="yes" data-id="${Number(application.id)}">Keladi</button>`;
      }
      if (application.contact_status === "yes" && application.attendance_status !== "no") {
        actions += `<button class="button danger small" data-attendance="no" data-id="${Number(application.id)}">Kelmaydi</button>`;
      }
    }
    const search = `${application.first_name} ${application.last_name} ${application.phone} ${application.id} ${courseName(application.course)}`.toLocaleLowerCase("uz-UZ");
    return `<article class="application-card" data-application-card data-search="${escapeHtml(search)}">
      <div class="card-top"><div><h3 class="student-name">${escapeHtml(application.first_name)} ${escapeHtml(application.last_name)}</h3><span class="application-id">Ariza #${Number(application.id)} · ${escapeHtml(localDateOnly(application.created_at))}</span></div><span class="status-pill">${Number(application.age)} yosh</span></div>
      <p class="course-line">${escapeHtml(courseName(application.course))} · ${application.gender === "female" ? "Ayol" : "Erkak"}</p>
      ${phone}${expected}
      <div class="status-row">${pill(contact)}${pill(attendance)}</div>
      ${(actions || profile) ? `<div class="card-actions">${actions}${profile}</div>` : ""}
    </article>`;
  }

  function overviewView() {
    const { admin, stats, applications, newUsers, today } = state.data;
    const recent = applications.filter((item) => item.local_day === today).slice(0, 4);
    return `<section class="hero-card dashboard-summary">
      <div class="bridge-art" aria-hidden="true"></div>
      <p>Assalomu alaykum, ${escapeHtml(admin.firstName)}!</p>
      <h2>Bugungi arizalar</h2>
      <p>${formatDay(today)} · Toshkent vaqti bilan 00:00 dan</p>
      <div class="hero-meta"><span class="hero-chip">${Number(newUsers)} ta yangi bot foydalanuvchisi</span><button class="hero-chip" type="button" data-tab="reports">Hisobotlar →</button></div>
    </section>
    <div class="stats-grid overview-stats">
      ${statCard("Bugungi arizalar", stats.total, "▤")}
      ${statCard("Aloqa kutilmoqda", stats.contact_pending, "◷", "alert")}
      ${statCard("Bog‘lanildi", stats.contact_yes, "✓", "success")}
      ${statCard("Eslatma kutilmoqda", stats.reminders_pending, "◴", "alert")}
      ${statCard("Keladi", stats.coming, "✓", "success")}
      ${statCard("Kelmaydi", stats.not_coming, "×", "danger")}
    </div>
    <div class="section-heading"><div><h2>Bugungi so‘nggi arizalar</h2></div><button class="text-button" data-tab="applications">Barchasi →</button></div>
    <div class="application-list">${recent.length ? recent.map(applicationCard).join("") : `<div class="empty-state">Bugun hali ariza kelmadi.</div>`}</div>
    ${admin.canManageApplications ? "" : `<p class="readonly-note">Siz arizalarni ko‘ra olasiz. Holatni o‘zgartirish arizalar adminiga ochiq.</p>`}`;
  }

  function formatDay(isoDay) {
    return isoDay.split("-").reverse().join(".");
  }

  const periods = { day: "Kunlik", week: "Haftalik", month: "Oylik" };

  function reportsView() {
    return `<section class="reports">
      <div class="section-heading"><div><h2>Hisobotlar</h2><p>Ariza yuborilgan sana · Toshkent vaqti</p></div>
        <button class="text-button" type="button" data-report-date="">${({day: "Bugun", week: "Shu hafta", month: "Shu oy"})[state.period]}</button>
      </div>
      <div class="period-tabs" role="group" aria-label="Hisobot davri">
        ${Object.entries(periods).map(([key, label]) => `<button type="button" data-period="${key}" aria-pressed="${state.period === key}">${label}</button>`).join("")}
      </div>
      <div class="date-controls">
        <button type="button" class="icon-button" data-report-prev aria-label="Oldingi davr" disabled>‹</button>
        <input id="report-date" type="date" aria-label="Davrdagi sanani tanlang" max="${state.data.today}" value="${state.reportDate || state.data.today}" />
        <button type="button" class="icon-button" data-report-next aria-label="Keyingi davr" disabled>›</button>
      </div>
      <div id="report-content" aria-live="polite"><section class="state-card"><div class="loader"></div>Hisobot tayyorlanmoqda…</section></div>
    </section>`;
  }

  function ranking(items, label, courseList = false) {
    let place = 0;
    return `<ol class="ranking">${items.map((item, index) => {
      if (!index || item.count !== items[index - 1].count) place = index + 1;
      const width = 100 * item.count / items[0].count;
      return `<li><span class="rank-place">${place}</span>
        <div class="rank-name">${escapeHtml(label(item))}
          ${courseList ? `<div class="track" aria-hidden="true"><i style="width:${width}%"></i></div>` : ""}
        </div>
        <strong>${Number(item.count)} ta</strong>
      </li>`;
    }).join("")}</ol>`;
  }

  function reportContent(report) {
    const { stats, uniqueApplicants, applicants, courses, days, start, last } = report;
    const range = start === last ? formatDay(start) : `${formatDay(start)} – ${formatDay(last)}`;
    const summary = `<article class="hero-card report-summary">
      <p>${periods[report.period]} hisobot · ${range}</p>
      <div><h2>${Number(stats.total)} ta ariza</h2><span>${Number(uniqueApplicants)} nafar arizachi</span></div>
    </article>`;
    if (!stats.total) return summary + `<div class="empty-state">Tanlangan davrda ariza kelmadi.</div>`;
    const peak = Math.max(1, ...days.map((day) => day.count));
    return summary + `<div class="stats-grid report-stats">
        ${statCard("Bog‘lanildi", stats.contact_yes, "✓", "success")}
        ${statCard("Bog‘lanilmadi", stats.contact_no + stats.contact_pending, "◷", "alert")}
        ${statCard("Keladi", stats.coming, "✓", "success")}
        ${statCard("Kelmaydi", stats.not_coming, "×", "danger")}
      </div>
      <div class="section-heading"><div><h2>Arizachilar reytingi</h2><p>Arizalar soni bo‘yicha${uniqueApplicants > 10 ? " · birinchi 10 nafar" : ""}</p></div></div>
      <section class="surface-card">${ranking(applicants, (item) => item.name)}</section>
      <div class="section-heading"><div><h2>Kurslar reytingi</h2><p>Har bir kursga kelgan arizalar</p></div></div>
      <section class="surface-card">${ranking(courses, (item) => courseName(item.course), true)}</section>
      ${report.period === "day" ? "" : `<div class="section-heading"><div><h2>Kunlar bo‘yicha</h2><p>Kunlik hisobotni ochish uchun sanani bosing</p></div></div>
        <section class="surface-card day-list">${days.map((day) => `
          <button type="button" data-day="${day.date}" aria-label="${formatDay(day.date)}, ${Number(day.count)} ta ariza">
            <time datetime="${day.date}">${formatDay(day.date).slice(0, 5)}</time>
            <span class="track"><i style="width:${100 * day.count / peak}%"></i></span>
            <strong>${Number(day.count)}</strong><span aria-hidden="true">›</span>
          </button>`).join("")}</section>`}`;
  }

  async function loadReport() {
    const id = ++reportRequest;
    const content = document.getElementById("report-content");
    const params = new URLSearchParams({ period: state.period });
    if (state.reportDate) params.set("date", state.reportDate);
    try {
      const report = await api(`/api/reports?${params}`);
      if (id !== reportRequest || !content.isConnected) return;
      const prev = main.querySelector("[data-report-prev]");
      const next = main.querySelector("[data-report-next]");
      prev.dataset.reportDate = report.previous;
      prev.disabled = false;
      if (report.next) {
        next.dataset.reportDate = report.next;
        next.disabled = false;
      }
      content.innerHTML = reportContent(report);
    } catch (error) {
      if (id !== reportRequest || !content.isConnected) return;
      content.innerHTML = `<div class="state-card">${escapeHtml(error.message)}<button class="button secondary" data-period="${state.period}">Qayta urinish</button></div>`;
    }
  }

  function applicationsView() {
    const visible = state.data.applications.filter((item) => {
      const query = state.query.trim().toLocaleLowerCase("uz-UZ");
      const haystack = `${item.first_name} ${item.last_name} ${item.phone} ${item.id} ${courseName(item.course)}`.toLocaleLowerCase("uz-UZ");
      return !query || haystack.includes(query);
    });
    return `<div class="section-heading"><div><h2>Arizalar</h2><p>So‘nggi 100 ta murojaat</p></div><span class="status-pill">${visible.length} ta</span></div>
      <div class="search-row"><span class="search-icon" aria-hidden="true">⌕</span><input id="application-search" type="search" placeholder="Ism, telefon yoki kurs bo‘yicha qidirish" value="${escapeHtml(state.query)}" /></div>
      <div class="application-list">${visible.length ? visible.map(applicationCard).join("") : `<div class="empty-state">Mos ariza topilmadi.</div>`}</div>
      ${state.data.admin.canManageApplications ? "" : `<p class="readonly-note">Holatlarni faqat arizalar admini o‘zgartira oladi.</p>`}`;
  }

  function reminderCard(arrival) {
    const isSent = Boolean(arrival.reminder_sent);
    const contact = Number(arrival.telegram_id) > 0
      ? `<a class="button secondary small" href="tg://user?id=${Number(arrival.telegram_id)}">Telegramdan bog‘lanish</a>`
      : "";
    const cancel = state.data.admin.canManageApplications
      ? `<button class="button danger small" data-attendance="no" data-id="${Number(arrival.id)}">Kelmaydi</button>`
      : "";
    return `<article class="reminder-card">
      <div class="card-top"><div><h3 class="student-name">${escapeHtml(arrival.first_name)} ${escapeHtml(arrival.last_name)}</h3><span class="application-id">Ariza #${Number(arrival.id)} · ${escapeHtml(courseName(arrival.course))}</span></div>${pill(isSent ? ["Yuborildi", "good"] : ["Kutilmoqda", "wait"])}</div>
      <div class="reminder-time"><span class="clock-dot" aria-hidden="true">◷</span>${escapeHtml(localDateTime(arrival.expected_at, true))} <span class="detail-line">Toshkent vaqti</span></div>
      <p class="detail-line">Telefon: ${escapeHtml(arrival.phone || "—")}</p>
      <div class="card-actions">${contact}${cancel}</div>
    </article>`;
  }

  function remindersView() {
    const arrivals = state.data.arrivals;
    return `<div class="section-heading"><div><h2>Kelish eslatmalari</h2><p>Rejalashtirilgan uchrashuvlar</p></div><span class="status-pill">${arrivals.length} ta</span></div>
      <div class="reminder-list">${arrivals.length ? arrivals.map(reminderCard).join("") : `<div class="empty-state">Hozircha kelish sanasi belgilangan ariza yo‘q.<br>Arizalar bo‘limidan kelish kuni va eslatma vaqtini belgilang.</div>`}</div>`;
  }

  function studentForm() {
    const courses = state.data.courses.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join("");
    return `<section class="form-card"><h3>Yangi foydalanuvchi qo‘shish</h3>
      <form id="student-form">
        <div class="form-grid">
          <label>Ismi<input name="firstName" autocomplete="given-name" maxlength="80" required /></label>
          <label>Familiyasi<input name="lastName" autocomplete="family-name" maxlength="80" required /></label>
          <label>Yoshi<input name="age" inputmode="numeric" type="number" min="1" max="120" required /></label>
          <label>Jinsi<select name="gender" required><option value="">Tanlang</option><option value="male">Erkak</option><option value="female">Ayol</option></select></label>
          <label class="wide">Kurs<select name="course" required><option value="">Kursni tanlang</option>${courses}</select></label>
          <label class="wide">Telefon raqami<input name="phone" type="tel" autocomplete="tel" maxlength="40" placeholder="+998 90 123 45 67" required /></label>
        </div>
        <p class="form-note">Ariza adminlarga yuboriladi. Telegram akkaunti bo‘lmasa, foydalanuvchiga profil havolasi qo‘shilmaydi.</p>
        <button class="button full" type="submit">Arizani yuborish</button>
      </form>
    </section>`;
  }

  function newsView() {
    const entries = state.data.news.map((item) => {
      const mediaLabel = item.media_type === "photo" ? "📷 Rasm" : item.media_type === "video" ? "🎥 Video" : "";
      return `<article class="news-item"><span class="news-date">${escapeHtml(localDateTime(item.created_at, true))}</span>${mediaLabel ? `<span class="news-media">${mediaLabel}</span>` : ""}${item.body ? `<p>${escapeHtml(item.body)}</p>` : ""}</article>`;
    }).join("");
    return `<div class="section-heading"><div><h2>Yangiliklar</h2><p>Botni boshlagan foydalanuvchilarga yuboriladi</p></div></div>
      <section class="form-card"><form id="news-form"><label>Yangilik matni<textarea name="text" maxlength="4000" placeholder="Rasm/video bilan 1024 belgigacha, matnning o‘zi 4000 belgigacha"></textarea></label><label>Rasm yoki video<input name="media" type="file" accept="image/jpeg,image/png,video/mp4" /></label><p class="form-note">JPG/PNG rasm — 10 MB gacha, MP4 video — 50 MB gacha. Matnsiz media ham yuborish mumkin. Xabar yuborilgach, uni qaytarib olish imkoni bo‘lmaydi.</p><button class="button full" type="submit">Yangilikni yuborish</button></form></section>
      <div class="section-heading"><div><h2>Yuborilganlar</h2><p>So‘nggi yangiliklar tarixi</p></div></div>
      <div class="news-list">${entries || `<div class="empty-state">Hozircha yangilik yuborilmagan.</div>`}</div>`;
  }

  function moreView() {
    return `<div class="section-heading"><div><h2>Boshqaruv</h2><p>Yangi foydalanuvchi va yangiliklar</p></div></div>
      ${studentForm()}
      <div style="height:14px"></div>
      ${newsView()}`;
  }

  function render() {
    if (!state.data) return;
    nav.hidden = false;
    nav.querySelectorAll("[data-tab]").forEach((button) => button.classList.toggle("active", button.dataset.tab === state.tab));
    const views = {
      overview: overviewView,
      applications: applicationsView,
      reports: reportsView,
      reminders: remindersView,
      more: moreView,
    };
    main.innerHTML = views[state.tab]();
    if (state.tab === "reports") loadReport();
  }

  function scheduleMidnight(delay) {
    clearTimeout(midnightTimer);
    midnightTimer = setTimeout(() => load(true), delay);
  }

  function refreshNewDay() {
    if (!state.data || document.hidden) return;
    const midnight = Date.parse(state.data.today + "T00:00:00+05:00") + 86400000;
    if (Date.now() >= midnight) load(true);
  }

  async function load(background = false) {
    const request = ++bootstrapRequest;
    if (!background) {
      main.innerHTML = `<section class="state-card"><div class="loader" aria-hidden="true"></div><p>Ma’lumotlar yangilanmoqda…</p></section>`;
    }
    try {
      const data = await api("/api/bootstrap");
      if (request !== bootstrapRequest) return;
      state.data = data;
      const midnight = Date.parse(data.today + "T00:00:00+05:00") + 86400000;
      const remaining = midnight - Date.now();
      scheduleMidnight(remaining > 0 ? remaining + 250 : 30000);
      if (!background || ["overview", "reports"].includes(state.tab)) render();
    } catch (error) {
      if (request !== bootstrapRequest) return;
      if (background && state.data) {
        scheduleMidnight(30000);
        showToast("Yangilashda xato. 30 soniyadan so‘ng qayta urinamiz.");
        return;
      }
      clearTimeout(midnightTimer);
      state.data = null;
      nav.hidden = true;
      main.innerHTML = `<section class="state-card"><strong>Admin panel ochilmadi</strong><span>${escapeHtml(error.message)}</span><span>Telegramdagi @lengbridgebot ichidan, admin akkauntingiz bilan oching.</span><button class="button" id="retry-button" type="button">Qayta urinish</button></section>`;
    }
  }

  function openAttendanceModal(applicationId, decision) {
    const application = state.data.applications.find((item) => Number(item.id) === Number(applicationId));
    const name = application ? `${application.first_name} ${application.last_name}` : `Ariza #${applicationId}`;
    const minDate = state.data.today;
    const tashkentToday = new Date(minDate + "T00:00:00Z");
    tashkentToday.setUTCDate(tashkentToday.getUTCDate() + 1);
    const dateValue = `${tashkentToday.getUTCFullYear()}-${String(tashkentToday.getUTCMonth() + 1).padStart(2, "0")}-${String(tashkentToday.getUTCDate()).padStart(2, "0")}`;
    const isComing = decision === "yes";
    modalRoot.innerHTML = `<div class="modal-backdrop" data-close-modal><section class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-handle"></div>
      <h2 class="modal-title" id="modal-title">${isComing ? "Kelish va eslatma vaqtini belgilang" : "«Kelmaydi» deb belgilash"}</h2>
      <p class="modal-subtitle">${escapeHtml(name)} · Ariza #${Number(applicationId)}</p>
      <form id="attendance-form" data-id="${Number(applicationId)}" data-status="${decision}">
        ${isComing
          ? `<div class="form-grid"><label class="wide">Kelish kuni<input name="arrivalDate" type="date" min="${minDate}" value="${dateValue}" required /></label><label class="wide">Eslatma vaqti<input name="arrivalTime" type="time" value="10:00" required /></label></div><p class="form-note">Eslatma Toshkent vaqti bo‘yicha shu sanada yuboriladi.</p>`
          : `<label>Sabab (ixtiyoriy)<textarea name="reason" maxlength="1000" placeholder="Bo‘sh qoldirishingiz mumkin"></textarea></label><p class="form-note">Sabab yozsangiz, u boshqa adminlarga yuboriladi.</p>`}
        <div class="modal-actions"><button class="button secondary" data-close-modal type="button">Bekor qilish</button><button class="button ${isComing ? "success" : "danger"}" type="submit">Saqlash</button></div>
      </form></section></div>`;
    modalRoot.querySelector(isComing ? "input" : "[type=submit]")?.focus();
  }

  async function submitAction(path, body, successTab = state.tab) {
    try {
      const result = await api(path, body);
      if (path === "/api/attendance") modalRoot.innerHTML = "";
      state.tab = successTab;
      showToast(result.message || "Saqlandi.");
      await load();
    } catch (error) {
      showToast(error.message);
    }
  }

  refresh.addEventListener("click", () => load());
  document.addEventListener("visibilitychange", refreshNewDay);
  window.addEventListener("pageshow", refreshNewDay);
  nav.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    state.tab = button.dataset.tab;
    state.query = "";
    render();
    window.scrollTo(0, 0);
  });

  main.addEventListener("click", async (event) => {
    const reportButton = event.target.closest("[data-period], [data-report-date], [data-day]");
    if (reportButton) {
      const { period, reportDate, day } = reportButton.dataset;
      if (period) state.period = period;
      if (day) state.period = "day";
      state.reportDate = day ?? reportDate ?? state.reportDate;
      if (state.reportDate === state.data.today) state.reportDate = "";
      render();
      window.scrollTo(0, 0);
      return;
    }
    const retry = event.target.closest("#retry-button");
    if (retry) {
      // Refresh the endpoint in cached GitHub Pages HTML, preserving Telegram's launch fragment.
      if (apiOrigin && location.hash.includes("tgWebAppData=")) {
        const url = new URL(location.href);
        url.searchParams.set("v", String(Date.now()));
        location.replace(url.href);
        return;
      }
      return load();
    }
    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
      state.tab = tabButton.dataset.tab;
      state.query = "";
      render();
      return;
    }
    const contactButton = event.target.closest("[data-contact]");
    if (contactButton) {
      contactButton.disabled = true;
      await submitAction("/api/contact", { applicationId: Number(contactButton.dataset.id), status: contactButton.dataset.contact });
      return;
    }
    const attendanceButton = event.target.closest("[data-attendance]");
    if (attendanceButton) openAttendanceModal(attendanceButton.dataset.id, attendanceButton.dataset.attendance);
  });

  main.addEventListener("change", (event) => {
    if (event.target.id !== "report-date") return;
    if (!event.target.validity.valid) {
      event.target.reportValidity();
      return;
    }
    state.reportDate = event.target.value === state.data.today ? "" : event.target.value;
    render();
  });

  main.addEventListener("input", (event) => {
    if (event.target.id !== "application-search") return;
    state.query = event.target.value;
    const query = state.query.trim().toLocaleLowerCase("uz-UZ");
    main.querySelectorAll("[data-application-card]").forEach((card) => {
      card.hidden = Boolean(query) && !card.dataset.search.includes(query);
    });
  });

  main.addEventListener("submit", async (event) => {
    const form = event.target;
    event.preventDefault();
    const submitButton = form.querySelector("[type=submit]");
    if (submitButton) submitButton.disabled = true;
    const values = Object.fromEntries(new FormData(form).entries());
    if (form.id === "student-form") {
      await submitAction("/api/student", values, "more");
    } else if (form.id === "news-form") {
      const newsData = new FormData(form);
      const media = newsData.get("media");
      const hasMedia = media instanceof File && media.size > 0;
      const text = String(newsData.get("text") || "").trim();
      if (!text && !hasMedia) {
        showToast("Yangilik matnini kiriting yoki rasm/video tanlang.");
      } else if (hasMedia && text.length > 1024) {
        showToast("Rasm yoki video bilan matn 1024 belgidan oshmasin.");
      } else if (hasMedia && !["image/jpeg", "image/png", "video/mp4"].includes(media.type)) {
        showToast("Faqat JPG/PNG rasm yoki MP4 video tanlang.");
      } else if (hasMedia && media.size > (media.type === "video/mp4" ? 50 : 10) * 1024 * 1024) {
        showToast(media.type === "video/mp4" ? "Video 50 MB dan oshmasin." : "Rasm 10 MB dan oshmasin.");
      } else {
        await submitAction("/api/news", newsData, "more");
      }
    }
    if (submitButton?.isConnected) submitButton.disabled = false;
  });

  modalRoot.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector("[type=submit]");
    if (button.disabled) return;
    button.disabled = true;
    const fields = Object.fromEntries(new FormData(form));
    await submitAction("/api/attendance", {
      applicationId: Number(form.dataset.id), status: form.dataset.status, ...fields,
    });
    button.disabled = false;
  });

  modalRoot.addEventListener("click", (event) => {
    if (event.target.matches("[data-close-modal]") && !modalRoot.querySelector("[type=submit]:disabled")) {
      modalRoot.innerHTML = "";
    }
  });

  function start(raw) {
    if (!raw || initData) return;
    initData = raw;
    refresh.hidden = false;
    load();
  }

  // Pass the signed string through unchanged. Only the server authenticates the user.
  start(new URLSearchParams(location.hash.slice(1)).get("tgWebAppData"));
  function connectTelegram() {
    const app = window.Telegram?.WebApp;
    if (!app) return;
    start(app.initData);
    app.ready();
    app.expand();
    if (app.isVersionAtLeast?.("6.9")) app.setHeaderColor("#ffc321");
    if (app.isVersionAtLeast?.("6.1")) app.setBackgroundColor("#faf8f1");
    app.onEvent?.("activated", refreshNewDay);
  }

  // Allow the WebView to finish loading even if telegram.org is slow.
  window.addEventListener("load", () => {
    if (window.Telegram?.WebApp) return connectTelegram();
    const sdk = document.createElement("script");
    sdk.src = "https://telegram.org/js/telegram-web-app.js?65";
    sdk.onload = connectTelegram;
    document.head.append(sdk);
  }, { once: true });
})();
