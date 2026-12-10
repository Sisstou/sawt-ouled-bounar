'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('issue categories match across cards, select options and Apps Script allowlist', () => {
  const html = read('index.html');
  const server = read('apps-script-test/Code.gs');
  const cards = [...html.matchAll(/data-category="([^"]+)"/g)].map((match) => match[1]);
  const select = html.match(/<select id="issueCategory"[\s\S]*?<\/select>/)?.[0];
  assert.ok(select, 'issue category select must exist');
  const options = [...select.matchAll(/<option(?:\s+value="([^"]*)")?[^>]*>([^<]*)<\/option>/g)]
    .slice(1)
    .map((match) => (match[1] || match[2]).trim());
  const allowlistSource = server.match(/const ALLOWED_CATEGORIES = \[([\s\S]*?)\];/)?.[1];
  assert.ok(allowlistSource, 'Apps Script category allowlist must exist');
  const allowed = JSON.parse('[' + allowlistSource + ']');
  assert.equal(cards.length, 12);
  assert.deepEqual(cards, options);
  assert.deepEqual(cards, allowed);
});

test('frontend payload contains every field consumed by doPost', () => {
  const frontend = read('app.js');
  const server = read('apps-script-test/Code.gs');
  const payloadBlock = frontend.match(/function buildSubmissionPayload\(form\)[\s\S]*?return \{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(payloadBlock, 'buildSubmissionPayload return object must exist');
  const payloadFields = new Set([...payloadBlock.matchAll(/^\s*([A-Za-z_$][\w$]*)\s*(?::|,)/gm)].map((match) => match[1]));
  const serverFields = [...server.matchAll(/data\.([A-Za-z_$][\w$]*)/g)].map((match) => match[1]);
  for (const field of new Set(serverFields)) {
    assert.ok(payloadFields.has(field), 'frontend payload is missing server field: ' + field);
  }
  assert.ok(server.includes('function doPost(e)'));
});

test('description maxlength keeps the maximum assembled payload below 1000 characters', () => {
  const html = read('index.html');
  assert.match(html, /id="issueDescription"[^>]*maxlength="700"/);
  const titleMax = 120;
  const descriptionMax = 700;
  const locationMax = 120;
  const locationPrefix = 'الموقع التقريبي: ';
  const separators = 2;
  const maximum = titleMax + descriptionMax + locationPrefix.length + locationMax + separators;
  assert.ok(maximum <= 1000, 'maximum payload length was ' + maximum);
  assert.equal(maximum, 959);
});
