'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('complaints page is Arabic RTL and presents the approved issue-intake flow', () => {
  const html = read('complaints.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /أوصل انشغالك إلينا/);
  assert.match(html, /منطقة والموضوع|اختر المنطقة والموضوع/);
  assert.match(html, /وصفاً عاماً/);
  assert.match(html, /لا ترسل بلاغات حقيقية|لا ترسل بلاغاً حقيقياً/);
});

test('the public Google Form is embedded and has a direct fallback link', () => {
  const html = read('complaints.html');
  const form = 'https://docs.google.com/forms/d/e/1FAIpQLScEVqoXxWN7yKLHX_lhgrqW07izBWd8kiJzXE5p2G0vj7nRhg/viewform';
  assert.ok(html.includes(form + '?embedded=true'));
  assert.ok(html.includes('title="نموذج إرسال انشغال سكان حي أولاد بونار"'));
  assert.ok(html.includes('href="' + form + '"'));
  assert.match(html, /loading="lazy"/);
  assert.match(html, /referrerpolicy="strict-origin-when-cross-origin"/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('the public page does not introduce direct identifiers or attachments', () => {
  const html = read('complaints.html');
  assert.doesNotMatch(html, /type=["'](?:tel|email|file)["']/i);
  assert.doesNotMatch(html, /name=["'](?:phone|email|address|title)["']/i);
  assert.match(html, /لا يطلب النموذج الاسم أو رقم الهاتف أو البريد الإلكتروني/);
  assert.match(html, /لا تكتب عنواناً سكنياً دقيقاً/);
  assert.match(html, /الصور والفيديو غير متاحين/);
});

test('the intake disclosure explains review, external processing and restricted response storage', () => {
  const html = read('complaints.html');
  assert.match(html, /نسخة اختبار عامة — لا ترسل بلاغات حقيقية/);
  assert.match(html, /جدول الاختبار خاصاً بالإدارة/);
  assert.match(html, /لا تُنشر الردود تلقائياً/);
  assert.match(html, /قد تعالج Google بيانات تقنية/);
  assert.match(html, /لا تستخدم هذه النسخة للاعتماد عليها في بلاغ حقيقي/);
});

test('the old local demo submission script is not loaded by the public page', () => {
  const html = read('complaints.html');
  assert.doesNotMatch(html, /complaints-demo\.js|complaintDemoForm|demoStatus/);
  assert.doesNotMatch(html, /<form\b[^>]*>/i);
});

test('the complaints layout retains responsive and visible keyboard-focus styling', () => {
  const css = read('complaints.css');
  assert.match(css, /@media\(max-width:650px\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /complaint-form-embed iframe/);
});

test('privacy copy discourages personal details and promises administrative review', () => {
  const html = read('complaints.html');
  assert.match(html, /لا تذكر أسماء أشخاص/);
  assert.match(html, /لا يكتب عنواناً سكنياً دقيقاً|لا تكتب عنواناً سكنياً دقيقاً/);
  assert.match(html, /لم يتم بعد اختبار دورة الإرسال والحفظ كاملةً/);
});
