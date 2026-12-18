'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'apps-script-test', 'Code.gs'), 'utf8');
const expectedSheetId = source.match(/const EXPECTED_TEST_SPREADSHEET_ID = "([^"]+)"/)?.[1];
assert.ok(expectedSheetId, 'TEST sheet guard must remain explicit in the isolated template');

function loadScript(options = {}) {
  const rows = [];
  let lockHeld = false;
  let verificationCalls = 0;
  let spreadsheetOpens = 0;
  let headerWrites = 0;
  const properties = {
    ENVIRONMENT: 'TEST',
    TEST_SPREADSHEET_ID: expectedSheetId,
    TURNSTILE_TEST_SECRET: 'DUMMY_TEST_SECRET',
    TURNSTILE_ALLOWED_HOSTNAME: 'test.example',
    ...options.properties,
  };
  const headers = options.headers || ['الرقم المرجعي', 'تاريخ الاختبار', 'مجال الانشغال', 'وصف تجريبي', 'الحالة'];
  const sheet = {
    getLastRow: () => options.lastRow ?? 0,
    getRange: () => ({
      setValues() { headerWrites += 1; },
      getDisplayValues: () => [headers],
    }),
    appendRow: (row) => rows.push(row),
  };
  const context = {
    LockService: { getScriptLock: () => ({
      waitLock() { lockHeld = true; },
      hasLock: () => lockHeld,
      releaseLock() { lockHeld = false; },
    }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key) => properties[key] || '' }) },
    UrlFetchApp: { fetch: () => {
      verificationCalls += 1;
      if (options.fetchThrows) throw new Error('simulated verification failure');
      return {
        getResponseCode: () => options.responseCode ?? 200,
        getContentText: () => JSON.stringify(options.turnstileResult || { success: true, hostname: 'test.example' }),
      };
    } },
    SpreadsheetApp: { openById: () => {
      spreadsheetOpens += 1;
      if (options.openThrows) throw new Error('simulated spreadsheet failure');
      return {
        getSheetByName: () => options.missingSheet ? null : sheet,
        insertSheet: () => sheet,
      };
    } },
    Utilities: { getUuid: () => '12345678-abcd-efgh' },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (value) => ({ getContent: () => value, setMimeType() { return this; } }),
    },
    Logger: { log() {} },
  };
  vm.runInNewContext(source, context, { filename: 'Code.gs' });
  return {
    context,
    rows,
    getVerificationCalls: () => verificationCalls,
    getSpreadsheetOpens: () => spreadsheetOpens,
    getHeaderWrites: () => headerWrites,
    getLockHeld: () => lockHeld,
  };
}

function post(context, payload) {
  const result = context.doPost({ parameter: { payload: JSON.stringify(payload) } });
  return JSON.parse(result.getContent());
}

function validPayload(overrides = {}) {
  return {
    category: 'انشغال آخر',
    description: 'اختبار تقني — لا يمثل بلاغاً حقيقياً',
    turnstileToken: 'DUMMY_VALID_TEST_TOKEN',
    website: '',
    ...overrides,
  };
}

test('doGet reports not_configured when TEST properties are incomplete', () => {
  const state = loadScript({ properties: { ENVIRONMENT: '', TEST_SPREADSHEET_ID: '' } });
  const result = JSON.parse(state.context.doGet().getContent());
  assert.equal(result.status, 'not_configured');
  assert.equal(result.environment, 'TEST');
});

test('doGet reports configured only when every TEST guard is present', () => {
  const state = loadScript();
  const result = JSON.parse(state.context.doGet().getContent());
  assert.equal(result.status, 'configured');
  assert.equal(result.environment, 'TEST');
  assert.notEqual(result.status, 'ready');
});

test('clean_ preserves LF and normalizes CRLF to LF', () => {
  const { context } = loadScript();
  assert.equal(context.clean_('first\nsecond\r\nthird', 100), 'first\nsecond\nthird');
});

test('clean_ replaces other control characters with spaces without changing ordinary text', () => {
  const { context } = loadScript();
  assert.equal(context.clean_('Plain text 123 !\twith\u0001 controls\rand punctuation.', 100),
    'Plain text 123 ! with  controls and punctuation.');
});

test('doPost stores a multiline description with its line breaks intact', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ description: 'السطر الأول\nالسطر الثاني\nالسطر الثالث' }));
  assert.equal(result.success, true);
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0][3], 'السطر الأول\nالسطر الثاني\nالسطر الثالث');
  assert.equal(state.getVerificationCalls(), 1);
  assert.equal(state.getLockHeld(), false);
});

test('doPost rejects a category containing a newline before Turnstile or sheet writes', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ category: 'انشغال\nآخر' }));
  assert.equal(result.error, 'INVALID_CATEGORY');
  assert.equal(state.rows.length, 0);
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost rejects a missing payload without external or spreadsheet calls', () => {
  const state = loadScript();
  const result = JSON.parse(state.context.doPost({ parameter: {} }).getContent());
  assert.equal(result.error, 'MISSING_PAYLOAD');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost rejects malformed JSON without external or spreadsheet calls', () => {
  const state = loadScript();
  const result = JSON.parse(state.context.doPost({ parameter: { payload: '{invalid' } }).getContent());
  assert.equal(result.error, 'INVALID_JSON');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost rejects a populated honeypot before Turnstile or spreadsheet access', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ website: 'bot-filled-value' }));
  assert.equal(result.error, 'HONEYPOT_REJECTED');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
  assert.equal(state.rows.length, 0);
});

test('doPost rejects an empty description before Turnstile or spreadsheet access', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ description: '   ' }));
  assert.equal(result.error, 'INVALID_DESCRIPTION');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost rejects a missing Turnstile token before external or spreadsheet calls', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ turnstileToken: '' }));
  assert.equal(result.error, 'MISSING_TURNSTILE_TOKEN');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost rejects a failed Turnstile response before opening the spreadsheet', () => {
  const state = loadScript({ turnstileResult: { success: false, hostname: 'test.example' } });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TURNSTILE_REJECTED');
  assert.equal(state.getVerificationCalls(), 1);
  assert.equal(state.getSpreadsheetOpens(), 0);
  assert.equal(state.rows.length, 0);
});

test('doPost rejects a Turnstile hostname mismatch before opening the spreadsheet', () => {
  const state = loadScript({ turnstileResult: { success: true, hostname: 'unexpected.example' } });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TURNSTILE_REJECTED');
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost refuses to run outside TEST environment', () => {
  const state = loadScript({ properties: { ENVIRONMENT: 'PRODUCTION' } });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TEST_ENVIRONMENT_NOT_CONFIGURED');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost refuses a missing TEST spreadsheet ID', () => {
  const state = loadScript({ properties: { TEST_SPREADSHEET_ID: '' } });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TEST_SPREADSHEET_ID_NOT_SET');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost refuses a spreadsheet ID outside the approved TEST allowlist', () => {
  const state = loadScript({ properties: { TEST_SPREADSHEET_ID: 'not-the-approved-test-sheet' } });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TEST_SPREADSHEET_ID_NOT_ALLOWED');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost rejects a mismatched header row and releases the script lock', () => {
  const state = loadScript({ lastRow: 1, headers: ['wrong', 'headers', 'for', 'this', 'sheet'] });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TEST_HEADERS_MISMATCH');
  assert.equal(state.getSpreadsheetOpens(), 1);
  assert.equal(state.rows.length, 0);
  assert.equal(state.getLockHeld(), false);
});

test('safeCell_ prefixes formula-like values to prevent spreadsheet formula injection', () => {
  const { context } = loadScript();
  for (const value of ['=1+1', '+SUM(A1:A2)', '-2+3', '@IMPORTXML("x")', '\tvalue', '\rvalue']) {
    assert.equal(context.safeCell_(value), "'" + value);
  }
  assert.equal(context.safeCell_('ordinary Arabic نص 123'), 'ordinary Arabic نص 123');
});

test('doPost returns a generic server error and releases the lock when spreadsheet access throws', () => {
  const state = loadScript({ openThrows: true });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TEST_SERVER_ERROR');
  assert.equal(state.getLockHeld(), false);
  assert.equal(state.rows.length, 0);
});

test('doPost initializes an empty TEST sheet with the expected headers before appending', () => {
  const state = loadScript({ missingSheet: true });
  const result = post(state.context, validPayload());
  assert.equal(result.success, true);
  assert.equal(state.getHeaderWrites(), 1);
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0][4], 'اختبار — غير حقيقي');
});


test('doPost rejects a description over 1000 characters before Turnstile or spreadsheet access', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ description: 'س'.repeat(1001), turnstileToken: '' }));
  assert.equal(result.error, 'INVALID_DESCRIPTION');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
  assert.equal(state.rows.length, 0);
});

test('doPost rejects Turnstile verification when the verification service is not HTTP 200', () => {
  const state = loadScript({ responseCode: 503 });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TURNSTILE_REJECTED');
  assert.equal(state.getVerificationCalls(), 1);
  assert.equal(state.getSpreadsheetOpens(), 0);
  assert.equal(state.rows.length, 0);
});

test('doPost fails closed when Turnstile configuration is missing', () => {
  const state = loadScript({ properties: { TURNSTILE_TEST_SECRET: '' } });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TURNSTILE_REJECTED');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
});

test('doPost stores formula-like description text as a literal-safe cell value', () => {
  const state = loadScript();
  const result = post(state.context, validPayload({ description: '=IMPORTXML("x","y")' }));
  assert.equal(result.success, true);
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0][3], '\'=IMPORTXML("x","y")');
});

test('doPost returns a generic error and does not open Sheets when Turnstile fetch throws', () => {
  const state = loadScript({ fetchThrows: true });
  const result = post(state.context, validPayload());
  assert.equal(result.error, 'TEST_SERVER_ERROR');
  assert.equal(state.getVerificationCalls(), 1);
  assert.equal(state.getSpreadsheetOpens(), 0);
  assert.equal(state.rows.length, 0);
  assert.equal(state.getLockHeld(), false);
});


test('doPost rejects oversized payloads before parsing, Turnstile, or Sheets access', () => {
  const state = loadScript();
  const result = JSON.parse(state.context.doPost({ parameter: { payload: 'x'.repeat(4097) } }).getContent());
  assert.equal(result.error, 'PAYLOAD_TOO_LARGE');
  assert.equal(state.getVerificationCalls(), 0);
  assert.equal(state.getSpreadsheetOpens(), 0);
  assert.equal(state.rows.length, 0);
});

test('doPost rejects JSON null, arrays, and primitives as invalid payloads', () => {
  for (const raw of ['null', '[]', '"text"', '42', 'true']) {
    const state = loadScript();
    const result = JSON.parse(state.context.doPost({ parameter: { payload: raw } }).getContent());
    assert.equal(result.error, 'INVALID_PAYLOAD', 'raw payload: ' + raw);
    assert.equal(state.getVerificationCalls(), 0);
    assert.equal(state.getSpreadsheetOpens(), 0);
    assert.equal(state.rows.length, 0);
  }
});
