/* Local-only interaction for the complaints design prototype.
 * Deliberately contains no fetch/XHR, storage, cookies, analytics or tracking.
 */
(() => {
  const form = document.getElementById("complaintDemoForm");
  const status = document.getElementById("demoStatus");
  if (!form || !status) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    status.className = "form-status success";
    status.textContent =
      "تم اختبار النموذج بنجاح. هذه رسالة تجريبية فقط: لم يُرسل البلاغ ولم يُحفظ أي نص، ولم يُنشأ رقم متابعة. استقبال البلاغات الحقيقية ما زال غير مفعّل.";
    form.reset();
    status.focus();
  });
})();
