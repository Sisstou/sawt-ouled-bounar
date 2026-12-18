/* Local-only preview behavior. No network, storage, cookies or analytics. */
(() => {
  const form = document.getElementById("complaintDemoForm");
  const status = document.getElementById("demoStatus");
  const description = document.getElementById("description");
  const charCount = document.getElementById("charCount");
  if (!form || !status || !description || !charCount) return;

  const updateCount = () => {
    charCount.textContent = `${description.value.length} / 1000`;
  };

  description.addEventListener("input", updateCount);
  updateCount();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    status.textContent = "";
    status.className = "form-status";

    if (!form.reportValidity()) return;

    status.textContent =
      "اكتملت معاينة النموذج بنجاح. للتوضيح: لم يُرسل أي بلاغ ولم يُحفظ أي نص، ولم يُنشأ رقم متابعة. استقبال البلاغات الحقيقية غير مفعّل حالياً.";
    form.reset();
    updateCount();
    status.focus();
  });
})();
