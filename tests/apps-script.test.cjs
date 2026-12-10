'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'apps-script-test', 'Code.gs'), 'utf8');
const expectedSheetId = source.match(/const EXPECTED_TEST_SPREADSHEET_ID = "([^"]+)"/)?.[1];
assert.ok(expectedSheetId, 'TEST sheet guard must remain explicit in the isolated template');

function loadScript() {
  const rows = [];
  let lockHeld = false;
  let verificationCalls = 0;
  const sheet = {
    getLastRow: () => 0,
    getRange: () => ({ setValues() {} }),
    appendRow: (row) => rows.push(row),
  };
  const properties = {
    ENVIRONMENT: 'TEST',
    TEST_SPREADSHEET_ID: expectedSheetId,
    TURNSTILE_TEST_SECRET: 'DUMMY_TEST_SECRET',
    TURNSTILE_ALLOWED_HOSTNAME: 'test.example',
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
      return {
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({ success: true, hostname: 'test.example' }),
      };
    } },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }) },
    Utilities: { getUuid: () => '12345678-abcd-efgh' },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (content) => ({ getContent: () => content, setMimeType() { return this; } }),
    },
    Logger: { log() {} },
  };
  vm.runInNewContext(source, context, { filename: 'Code.gs' });
  return { context, rows, getVerificationCalls: () => verificationCalls };
}

function post(context, payload) {
  const result = context.doPost({ parameter: { payload: JSON.stringify(payload) } });
  return JSON.parse(result.getContent());
}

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
  const { context, rows, getVerificationCalls } = loadScript();
  const result = post(context, {
    category: 'انشغال آخر',
    description: 'السطر الأول\nالسطر الثاني\nالسطر الثالث',
    turnstileToken: 'DUMMY_VALID_TEST_TOKEN',
    website: '',
  });
  assert.equal(result.success, true);
  assert.equal(rows.length, 1);
  assert.equal(rows[0][3], 'السطر الأول\nالسطر الثاني\nالسطر الثالث');
  assert.equal(getVerificationCalls(), 1);
});

test('doPost rejects a category containing a newline before Turnstile or sheet writes', () => {
  const { context, rows, getVerificationCalls } = loadScript();
  const result = post(context, {
    category: 'انشغال\nآخر',
    description: 'وصف اختبار',
    turnstileToken: 'DUMMY_VALID_TEST_TOKEN',
    website: '',
  });
  assert.equal(result.error, 'INVALID_CATEGORY');
  assert.equal(rows.length, 0);
  assert.equal(getVerificationCalls(), 0);
});
