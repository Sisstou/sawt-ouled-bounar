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
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") !== "true";
  setMenuOpen(isOpen);
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    setMenuOpen(false);
    if (window.matchMedia("(max-width: 650px)").matches) {
      menuToggle?.focus({ preventScroll: true });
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
    `المرجع التجريبي ${reference} لمجال «${selectedCategory}». يمكنك تجربته في قسم المتابعة قبل إعادة تحميل الصفحة. لم تُحفظ أي بيانات ولم يتم إرسالها.`,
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
