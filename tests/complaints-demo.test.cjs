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
  assert.match(html, /منطقة الانشغال/);
  assert.match(html, /مجال الانشغال/);
  assert.match(html, /وصف الانشغال/);
  assert.match(html, /لن يُنشر أي انشغال تلقائياً/);
});

test('the area selector contains the eight approved neighborhood areas', () => {
  const html = read('complaints.html');
  for (const area of ['الوسط', 'الساحلية', 'الشرقية', 'الغربية', 'العليا', 'السفلى', 'طوالبية', 'لاكريك']) {
    assert.ok(html.includes(`<option value="${area}">${area}</option>`), `missing area: ${area}`);
  }
});

test('the category selector contains only the first-phase issue categories', () => {
  const html = read('complaints.html');
  for (const category of ['الطرقات والأرصفة', 'الإنارة العمومية', 'النظافة والنفايات', 'مياه الشرب', 'الصرف الصحي', 'النقل والمواصلات', 'التهيئة والعمران', 'أخرى']) {
    assert.ok(html.includes(`<option value="${category}">${category}</option>`), `missing category: ${category}`);
  }
});

test('the public form collects no direct identifiers, precise address or attachments', () => {
  const html = read('complaints.html');
  assert.doesNotMatch(html, /type="tel"|type="email"|name="phone"|name="email"|name="address"|type="file"|name="title"|id="title"/i);
  assert.match(html, /name="area"/);
  assert.match(html, /name="category"/);
  assert.match(html, /name="description"/);
  assert.match(html, /maxlength="1000"/);
  assert.match(html, /minlength="20"/);
  assert.match(html, /لا تكتب عنواناً سكنياً دقيقاً/);
  assert.match(html, /الصور والفيديو غير متاحين/);
});

test('the prototype is explicitly disabled for real submissions and fails closed', () => {
  const html = read('complaints.html');
  assert.match(html, /استقبال البلاغات الحقيقية غير مفعّل/);
  assert.match(html, /لن يتم إرسال أي نص أو حفظه/);
  assert.doesNotMatch(html, /\sonsubmit\s*=/i);
  assert.doesNotMatch(html, /<form[^>]+(?:action|method)=/i);
  const script = read('complaints-demo.js');
  assert.match(script, /event\.preventDefault\(\)/);
  assert.match(script, /لم يُرسل أي بلاغ ولم يُحفظ أي نص/);
  assert.doesNotMatch(script, /fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|indexedDB/i);
});

test('the prototype has an accessible character counter and mobile-friendly controls', () => {
  const html = read('complaints.html');
  const css = read('complaints.css');
  const script = read('complaints-demo.js');
  assert.match(html, /id="charCount" aria-live="polite"/);
  assert.match(html, /id="demoStatus" role="status" aria-live="polite"/);
  assert.match(script, /description\.addEventListener\("input", updateCount\)/);
  assert.match(css, /@media\(max-width:650px\)/);
  assert.match(css, /min-height:54px/);
  assert.match(css, /:focus-visible/);
});

test('privacy copy avoids claiming control over browser-managed temporary state', () => {
  const html = read('complaints.html');
  assert.match(html, /لا نطلب الاسم أو رقم الهاتف أو البريد الإلكتروني/);
  assert.match(html, /لا تذكر أسماء أشخاص/);
  assert.match(html, /لن يُنشر أي انشغال تلقائياً/);
});
