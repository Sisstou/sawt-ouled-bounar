const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const issueForm = document.getElementById("issueForm");
const issueCategory = document.getElementById("issueCategory");
const issueFormStatus = document.getElementById("issueFormStatus");
const trackingForm = document.getElementById("trackingForm");
const trackingReference = document.getElementById("trackingReference");
const trackingStatus = document.getElementById("trackingStatus");

// Live submission stays disabled until the Apps Script endpoint is published and verified.
// Never switch this to "live" or add a URL before the endpoint and response flow are tested.
const submissionConfig = Object.freeze({ mode: "demo", webAppUrl: "" });
const isDemoMode = submissionConfig.mode !== "live" || !submissionConfig.webAppUrl;

const demoTrackingData = Object.assign(Object.create(null), {
  "DEMO-001": { status: "قيد المراجعة", message: "تم استلام المشاركة التجريبية وتنتظر المراجعة." },
  "DEMO-002": { status: "قيد المعالجة", message: "أُحيلت المشاركة التجريبية إلى مرحلة المعالجة." },
  "DEMO-003": { status: "تمت المعالجة", message: "اكتملت معالجة السجل التجريبي للمعاينة." },
});
let nextDemoNumber = 9;

function setMenuOpen(isOpen) {
  if (!menuToggle || !mainNav) return;
  mainNav.classList.toggle("open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "إغلاق القائمة" : "فتح القائمة");
}

function buildSubmissionPayload(form) {
  const formData = new FormData(form);
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const location = String(formData.get("location") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const turnstileToken = String(form.querySelector('[name="cf-turnstile-response"]')?.value || "").trim();

  // Apps Script currently reads e.parameter.payload and expects these fields.
  // The title and approximate location are folded into the description.
  const details = [title, description, location ? `الموقع التقريبي: ${location}` : ""]
    .filter(Boolean)
    .join("\n");

  return {
    category,
    description: details,
    name: "",
    phone: "",
    turnstileToken,
    website: String(formData.get("website") || "").trim(),
  };
}

function showStatus(container, title, message, kind = "success") {
  if (!container) return;
  const heading = document.createElement("strong");
  heading.textContent = title;
  const description = document.createElement("span");
  description.textContent = message;
  container.className = `form-status ${kind}`;
  container.replaceChildren(heading, description);
}

function focusSection(id) {
  const section = document.getElementById(id);
  if (!section) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") !== "true";
  setMenuOpen(isOpen);
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    setMenuOpen(false);
    if (window.matchMedia("(max-width: 650px)").matches) {
      const href = link.getAttribute("href") || "";
      const target = href.startsWith("#") ? document.getElementById(href.slice(1)) : null;
      if (target) {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mainNav?.classList.contains("open")) {
    setMenuOpen(false);
    menuToggle?.focus();
  }
});

document.querySelectorAll("[data-category]").forEach((card) => {
  card.addEventListener("click", () => {
    if (issueCategory) issueCategory.value = card.dataset.category || "";
    focusSection("submit-issue");
    document.getElementById("issueTitle")?.focus({ preventScroll: true });
  });
});

issueForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  // The current release intentionally simulates submissions; no network request is made.
  if (!isDemoMode) {
    showStatus(issueFormStatus, "الإرسال الحقيقي غير مفعّل", "يلزم استكمال اختبار نقطة الاستقبال قبل تفعيل إرسال البلاغات.", "error");
    return;
  }
  const preparedPayload = buildSubmissionPayload(issueForm);
  if (!preparedPayload.turnstileToken) {
    showStatus(issueFormStatus, "التحقق الأمني غير مكتمل", "أكمل اختبار Cloudflare Turnstile أولاً. لم يتم إرسال أي بيانات.", "error");
    return;
  }
  if (!preparedPayload.category || !preparedPayload.description || preparedPayload.description.length > 1000) {
    showStatus(issueFormStatus, "البيانات غير مكتملة", "تحقق من المجال والوصف، واجعل مجموع العنوان والوصف والموقع ضمن 1000 حرف. لم يتم إرسال أي بيانات.", "error");
    return;
  }

  if (!issueForm.checkValidity()) {
    issueForm.reportValidity();
    return;
  }

  const reference = `DEMO-${String(nextDemoNumber).padStart(3, "0")}`;
  nextDemoNumber += 1;
  const selectedCategory = issueCategory?.value || "المجال المختار";

  // Keep the generated reference trackable only in this page session.
  demoTrackingData[reference] = {
    status: "قيد المراجعة",
    message: `تم إنشاء مشاركة تجريبية في مجال «${selectedCategory}» وتنتظر المراجعة.`,
  };

  issueForm.reset();
  showStatus(
    issueFormStatus,
    "تمت المحاكاة بنجاح",
    `المرجع التجريبي ${reference} لمجال «${selectedCategory}». تم فحص توافق الحقول محلياً ووجود رمز Turnstile؛ لم يُرسل الطلب إلى Apps Script ولم تُحفظ أي بيانات.`,
  );
});

trackingForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const reference = trackingReference?.value.trim().toUpperCase() || "";
  const record = Object.prototype.hasOwnProperty.call(demoTrackingData, reference)
    ? demoTrackingData[reference]
    : null;
  if (!record) {
    showStatus(
      trackingStatus,
      "المرجع غير موجود في المعاينة",
      "جرّب مرجعاً أنشأته للتو أو DEMO-001 أو DEMO-002 أو DEMO-003. تختفي الإحالات المنشأة عند إعادة تحميل الصفحة.",
      "error",
    );
    return;
  }

  showStatus(
    trackingStatus,
    `${reference} · ${record.status}`,
    `${record.message} لا تمثل هذه النتيجة بلاغاً حقيقياً.`,
  );
});

document.getElementById("year")?.replaceChildren(
  document.createTextNode(String(new Date().getFullYear())),
);
