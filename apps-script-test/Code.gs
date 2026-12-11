/**
 * Sawt Ouled Bounar — isolated TEST endpoint only.
 *
 * Required Script Properties:
 *   ENVIRONMENT = TEST
 *   TEST_SPREADSHEET_ID = ID of a dedicated TEST spreadsheet (never production)
 *   TURNSTILE_TEST_SECRET = test widget secret (never commit or share)
 *   TURNSTILE_ALLOWED_HOSTNAME = exact authorized preview hostname
 *
 * This script intentionally refuses to run without explicit TEST configuration.
 */
const EXPECTED_TEST_SPREADSHEET_ID = "1P8FjkA9xbn83gLPlnvOJtGd2XwNIrjC_sen9LDzMdCU";
const MAX_PAYLOAD_CHARS = 4096;
const TEST_TAB_NAME = "TEST_ISSUES";
const TEST_HEADERS = [
  "الرقم المرجعي",
  "تاريخ الاختبار",
  "مجال الانشغال",
  "وصف تجريبي",
  "الحالة"
];
const ALLOWED_CATEGORIES = [
  "الكهرباء والإنارة",
  "مياه الشرب",
  "الصرف الصحي",
  "الطرقات والأرصفة",
  "النظافة والنفايات",
  "النقل والمواصلات",
  "الأمن والسلامة",
  "الشواطئ والمساحات",
  "المدارس والمرافق",
  "التهيئة والعمران",
  "الشباب والمجتمع",
  "انشغال آخر"
];

function doGet() {
  const props = PropertiesService.getScriptProperties();
  const configured =
    props.getProperty("ENVIRONMENT") === "TEST" &&
    props.getProperty("TEST_SPREADSHEET_ID") === EXPECTED_TEST_SPREADSHEET_ID &&
    Boolean(props.getProperty("TURNSTILE_TEST_SECRET")) &&
    Boolean(props.getProperty("TURNSTILE_ALLOWED_HOSTNAME"));

  // Configuration presence is not a live health check; never report "ready".
  return json__({
    success: true,
    service: "Sawt Ouled Bounar TEST",
    status: configured ? "configured" : "not_configured",
    environment: "TEST"
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty("ENVIRONMENT") !== "TEST") {
      return json_({ success: false, error: "TEST_ENVIRONMENT_NOT_CONFIGURED" });
    }

    // Fail closed: TEST may write only to the single, explicitly approved TEST sheet.
    // This prevents a mistaken Script Property from redirecting writes to production.
    const spreadsheetId = props.getProperty("TEST_SPREADSHEET_ID");
    if (!spreadsheetId) {
      return json_({ success: false, error: "TEST_SPREADSHEET_ID_NOT_SET" });
    }
    if (spreadsheetId !== EXPECTED_TEST_SPREADSHEET_ID) {
      return json_({ success: false, error: "TEST_SPREADSHEET_ID_NOT_ALLOWED" });
    }

    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) return json_({ success: false, error: "MISSING_PAYLOAD" });
    // Reject oversized requests before JSON parsing or any external/service work.
    if (typeof raw !== "string" || raw.length > MAX_PAYLOAD_CHARS) {
      return json_({ success: false, error: "PAYLOAD_TOO_LARGE" });
    }

    let data;
    try { data = JSON.parse(raw); }
    catch (_) { return json_({ success: false, error: "INVALID_JSON" }); }
    // JSON primitives, null, and arrays are not valid report payloads.
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return json_({ success: false, error: "INVALID_PAYLOAD" });
    }

    if (String(data.website || "").trim()) {
      return json_({ success: false, error: "HONEYPOT_REJECTED" });
    }

    const category = clean_(data.category, 80);
    // Validate the full normalized description before any length truncation.
    const description = cleanText_(data.description);
    const token = String(data.turnstileToken || "").trim();

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return json_({ success: false, error: "INVALID_CATEGORY" });
    }
    if (!description || description.length > 1000) {
      return json_({ success: false, error: "INVALID_DESCRIPTION" });
    }
    if (!token) return json_({ success: false, error: "MISSING_TURNSTILE_TOKEN" });

    const verification = verifyTestTurnstile_(token, props);
    if (!verification.success) {
      return json_({ success: false, error: "TURNSTILE_REJECTED" });
    }

    lock.waitLock(15000);
    const ss = SpreadsheetApp.openById(spreadsheetId);
    let sheet = ss.getSheetByName(TEST_TAB_NAME);
    if (!sheet) sheet = ss.insertSheet(TEST_TAB_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, TEST_HEADERS.length).setValues([TEST_HEADERS]);
    } else {
      const actual = sheet.getRange(1, 1, 1, TEST_HEADERS.length).getDisplayValues()[0];
      if (JSON.stringify(actual) !== JSON.stringify(TEST_HEADERS)) {
        return json_({ success: false, error: "TEST_HEADERS_MISMATCH" });
      }
    }

    const reference = "TEST-OB-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    sheet.appendRow([
      reference,
      new Date(),
      safeCell_(category),
      safeCell_(description),
      "اختبار — غير حقيقي"
    ]);
    return json_({ success: true, reference: reference, status: "TEST_ONLY" });
  } catch (err) {
    return json_({ success: false, error: "TEST_SERVER_ERROR" });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function verifyTestTurnstile_(token, props) {
  const secret = props.getProperty("TURNSTILE_TEST_SECRET");
  const allowedHostname = props.getProperty("TURNSTILE_ALLOWED_HOSTNAME");
  if (!secret || !allowedHostname) return { success: false };

  const response = UrlFetchApp.fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "post",
    payload: { secret: secret, response: token },
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) return { success: false };

  const result = JSON.parse(response.getContentText() || "{}");
  return {
    success: result.success === true && result.hostname === allowedHostname
  };
}

/**
 * Safe negative test: constructs the exact e.parameter.payload shape expected
 * by doPost. A deliberately invalid token must be rejected before Sheets opens.
 * Run manually from the TEST project only after setting TEST Script Properties.
 */
function testInvalidTokenOnly() {
  const result = doPost({
    parameter: {
      payload: JSON.stringify({
        category: "انشغال آخر",
        description: "اختبار تقني — رمز غير صالح — لا يمثل بلاغاً حقيقياً",
        turnstileToken: "INVALID_TEST_TOKEN",
        website: ""
      })
    }
  });
  const body = JSON.parse(result.getContent());
  if (body.error !== "TURNSTILE_REJECTED") {
    throw new Error("FAIL: expected TURNSTILE_REJECTED; received " + String(body.error || "no error"));
  }
  Logger.log("PASS: invalid Turnstile token rejected before any spreadsheet write.");
  return body;
}

/** Safe negative test: no token is supplied and no external request is made. */
function testMissingTokenOnly() {
  const result = doPost({
    parameter: {
      payload: JSON.stringify({
        category: "انشغال آخر",
        description: "اختبار تقني — رمز مفقود — لا يمثل بلاغاً حقيقياً",
        turnstileToken: "",
        website: ""
      })
    }
  });
  const body = JSON.parse(result.getContent());
  if (body.error !== "MISSING_TURNSTILE_TOKEN") {
    throw new Error("FAIL: expected MISSING_TURNSTILE_TOKEN; received " + String(body.error || "no error"));
  }
  Logger.log("PASS: missing Turnstile token rejected.");
  return body;
}


/** Safe negative test: an overlong description must be rejected before token verification or Sheets access. */
function testOverlongDescriptionOnly() {
  const result = doPost({
    parameter: {
      payload: JSON.stringify({
        category: "انشغال آخر",
        description: "س".repeat(1001),
        turnstileToken: "",
        website: ""
      })
    }
  });
  const body = JSON.parse(result.getContent());
  if (body.error !== "INVALID_DESCRIPTION") {
    throw new Error("FAIL: expected INVALID_DESCRIPTION; received " + String(body.error || "no error"));
  }
  Logger.log("PASS: overlong description rejected before any spreadsheet write.");
  return body;
}

/**
 * Positive TEST-only submission.
 * Add a short-lived, valid token from the TEST Turnstile widget to Script Properties
 * under TEST_TURNSTILE_TOKEN immediately before running this function.
 * The token property is deleted before the request is processed.
 * The server-side guards still restrict all writes to the approved TEST spreadsheet.
 */
function testValidSubmissionOnly() {
  const props = PropertiesService.getScriptProperties();
  const token = String(props.getProperty("TEST_TURNSTILE_TOKEN") || "").trim();
  if (!token) {
    throw new Error("TEST_TURNSTILE_TOKEN is missing. Add a fresh token from the TEST widget, then run again.");
  }
  props.deleteProperty("TEST_TURNSTILE_TOKEN");
  const result = doPost({
    parameter: {
      payload: JSON.stringify({
        category: "انشغال آخر",
        description: "اختبار تقني — إرسال تجريبي آلي — لا يمثل بلاغاً حقيقياً",
        turnstileToken: token,
        website: ""
      })
    }
  });
  const body = JSON.parse(result.getContent());
  if (body.success !== true || body.status !== "TEST_ONLY" || !/^TEST-OB-/.test(String(body.reference || ""))) {
    throw new Error("FAIL: TEST submission was not accepted. Server response: " + JSON.stringify(body));
  }
  Logger.log("PASS: synthetic TEST row created. Reference: " + body.reference);
  return body;
}

function cleanText_(value) {
  return String(value == null ? "" : value)
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u001F\u007F]/g, character => character === "\n" ? "\n" : " ")
    .trim();
}
function clean_(value, maxLength) {
  return cleanText_(value).slice(0, maxLength);
}
function safeCell_(value) {
  const text = String(value == null ? "" : value);
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

function json_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
