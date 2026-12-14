    let turnstileToken = "";
    let widgetReady = false;
    let turnstileWidgetId = null;

    function getValidatedWebAppUrl(value) {
      try {
        const url = new URL(String(value || "").trim());
        if (
          url.protocol !== "https:" ||
          url.hostname !== "script.google.com" ||
          url.port !== "" ||
          url.username !== "" ||
          url.password !== "" ||
          url.search !== "" ||
          url.hash !== "" ||
          !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)
        ) {
          return null;
        }
        return url;
      } catch (_) {
        return null;
      }
    }

    function isValidWebAppUrl(value) {
      return getValidatedWebAppUrl(value) !== null;
    }

    function updateSendState() {
      const url = document.getElementById("web-app-url")?.value.trim() || "";
      const button = document.getElementById("send-test");
      // Fallback: read the token directly if the widget callback was delayed.
      if (!turnstileToken && window.turnstile && turnstileWidgetId !== null) {
        try {
          turnstileToken = window.turnstile.getResponse(turnstileWidgetId) || "";
        } catch (_) {
          turnstileToken = "";
        }
      }
      if (button) button.disabled = !turnstileToken || !isValidWebAppUrl(url);
    }

    function onTurnstileLoad() {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", onTurnstileLoad, { once: true });
        return;
      }
      if (!window.turnstile || widgetReady) return;
      widgetReady = true;
      try {
        turnstileWidgetId = window.turnstile.render("#turnstile-widget", {
        sitekey: "0x4AAAAAAGjDwi6fiGRlewZP",
        callback: function (token) {
          turnstileToken = token;
          updateSendState();
          document.getElementById("status").textContent = "تم التحقق من الرمز. أدخل رابط Web App الخاص ببيئة TEST لتفعيل الإرسال.";
        },
        "expired-callback": function () {
          turnstileToken = "";
          updateSendState();
          document.getElementById("status").textContent = "انتهت صلاحية الرمز. أعد إكمال التحقق.";
        },
        "error-callback": function () {
          turnstileToken = "";
          updateSendState();
          document.getElementById("status").textContent = "تعذر تحميل التحقق. أعد تحميل الصفحة وحاول مرة أخرى.";
        }
        });
      } catch (error) {
        widgetReady = false;
        document.getElementById("status").textContent = "تعذر تهيئة Cloudflare Turnstile. أعد تحميل الصفحة وحاول مرة أخرى.";
      }
    }

    document.addEventListener("DOMContentLoaded", function () {
      document.getElementById("web-app-url").addEventListener("input", updateSendState);
      document.getElementById("send-test").addEventListener("click", submitTestOnly);
      updateSendState();
    });

    function submitTestOnly() {
      const endpointInput = document.getElementById("web-app-url")?.value || "";
      const validatedEndpoint = getValidatedWebAppUrl(endpointInput);
      if (!turnstileToken || !validatedEndpoint) {
        updateSendState();
        document.getElementById("status").textContent = "أكمل تحقق Turnstile وأدخل رابط Web App صالحاً لبيئة TEST.";
        return;
      }
      const payload = {
        category: "انشغال آخر",
        description: "اختبار تقني فقط — لا يمثل بلاغاً حقيقياً",
        website: "",
        turnstileToken: turnstileToken
      };
      const form = document.getElementById("test-form");
      // Only the canonical URL returned by the strict HTTPS/host/path allowlist is assigned.
      form.action = validatedEndpoint.href;
      document.getElementById("payload").value = JSON.stringify(payload);
      document.getElementById("send-test").disabled = true;
      document.getElementById("status").textContent = "فُتح تبويب لعرض استجابة خادم TEST. تحقق من ظهور success: true؛ وإذا ظهرت رسالة خطأ فسجّل نصها دون مشاركة أي رمز تحقق.";
      form.target = "_blank";
      form.submit();
      turnstileToken = "";
    }
