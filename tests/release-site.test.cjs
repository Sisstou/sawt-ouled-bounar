'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = (name) => fs.readFileSync(name, 'utf8');

test('public homepage is Arabic RTL and includes the approved first-release sections', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  for (const id of ['home', 'priorities', 'participate', 'about']) assert.match(html, new RegExp('id="' + id + '"'));
  const hrefs = [...html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(hrefs.some((href) => href === 'https://forms.gle/7Urq2sMsp8pBR7FRA'));
  assert.match(html, /استبيان السكان · 16 سؤالاً/);
  assert.match(html, /aria-label="تسجيل انشغال عبر النموذج النصي"/);
  assert.match(html, /استقبال الانشغالات النصية متاح/);
  assert.doesNotMatch(html, /تسجيل انشغال \(قريباً\)|قيد التفعيل/);
});

test('priority cards are informational and not fake reports', () => {
  const html = read('index.html');
  assert.equal((html.match(/class="issue-card"/g) || []).length, 12);
  assert.match(html, /ليست بلاغات مسجلة أو شكاوى قيد المعالجة/);
  assert.doesNotMatch(html, /id="issueForm"|id="trackingForm"|DEMO-00/);
});

test('complaints page presents the text-only report link without collecting personal fields', () => {
  const html = read('complaints.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /تسجيل بلاغ جديد/);
  assert.match(html, /استقبال البلاغات النصية متاح/);
  assert.match(html, /docs\.google\.com\/forms\/d\/e\/1FAIpQLSeO8n1m7mnr3Y2kHaa5gS2x1rqKsdH_KY51bjqdTdwEmqTJ8w\/viewform/);
  assert.match(html, /تسجيل بلاغ الآن/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /لا يطلب النموذج الاسم أو رقم الهاتف أو البريد الإلكتروني/);
  assert.match(html, /سجل خاص بالإدارة/);
  assert.match(html, /قد تعالج Google بيانات تقنية/);
  assert.doesNotMatch(html, /<iframe\b|type=["'](?:file|email|tel)["']/i);
  assert.doesNotMatch(html, /name=["'](?:name|phone|email|address)["']/i);
  assert.doesNotMatch(html, /complaints-demo\.js|complaintDemoForm|demoStatus/);
});

test('mobile navigation uses accessible state and no storage or network submission', () => {
  const js = read('app.js');
  assert.match(js, /aria-expanded/);
  assert.match(js, /Escape/);
  assert.match(js, /new Date\(\)\.getFullYear/);
  assert.doesNotMatch(js, /fetch\s*\(|localStorage|sessionStorage|issueForm|trackingForm/);
});

test('no private test or admin surfaces are linked from the public homepage', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /admin\.html|turnstile-test\.html|apps-script-test/);
});

test('public JavaScript avoids unsafe DOM injection and dynamic code execution sinks', () => {
  const js = read('app.js');
  assert.doesNotMatch(js, /\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval|Function)\b/);
});

test('links opened in a new tab include reverse-tabnabbing protections when present', () => {
  const html = read('index.html');
  const externalNewTabLinks = html.match(/<a\b[^>]*target="_blank"[^>]*>/g) || [];
  for (const tag of externalNewTabLinks) {
    const rel = tag.match(/\brel="([^"]*)"/);
    const tokens = rel ? rel[1].split(/\s+/) : [];
    assert.ok(tokens.includes('noopener'), 'new-tab link must include rel=noopener');
    assert.ok(tokens.includes('noreferrer'), 'new-tab link must include rel=noreferrer');
  }
});


test('services directory is an empty verified-only placeholder', () => {
  const html = read('index.html');
  assert.match(html, /id="services"/);
  assert.match(html, /لم تُنشر إدراجات بعد/);
  assert.match(html, /قيد الإعداد/);
  assert.doesNotMatch(html, /class="service-card"/);
});

test('public pages do not request third-party font services', () => {
  const fontHosts = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
  for (const page of ['index.html', 'complaints.html', 'styles.css']) {
    const html = read(page);
    const urls = html.match(/(?:https?:)?\/\/[^\s"'<>()]+/gi) ?? [];
    assert.deepEqual(urls.filter((u) => URL.canParse(u, 'https://site.invalid') &&
      fontHosts.has(new URL(u, 'https://site.invalid').hostname)), []);
  }
});

test('homepage retains privacy-conscious GA4 without custom report-content events', () => {
  const html = read('index.html');
  assert.match(html, /G-JC7SY14QER/);
  assert.match(html, /allow_google_signals: false/);
  assert.match(html, /allow_ad_personalization_signals: false/);
  assert.doesNotMatch(html, /gtag\(['"]event['"],[^)]*(?:complaint|report|description)/i);
});
