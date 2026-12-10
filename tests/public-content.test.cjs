'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {};
    this.style = {}; this.className = ''; this._text = ''; this.listeners = {};
    this.value = ''; this.dataset = {};
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map((x) => x.textContent).join(''); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; this._text = ''; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] || null; }
  appendChild(node) { this.children.push(node); return node; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  querySelectorAll() { return []; }
  querySelector(selector) {
    if (selector === '[name="cf-turnstile-response"]') return { value: 'TEST-TOKEN' };
    return null;
  }
  classList = { toggle() {}, contains() { return false; } };
  checkValidity() { return true; }
  reportValidity() {}
  reset() {}
}
function runScript(filename, { ids, payload, fetchError, httpOk = true } = {}) {
  const elements = Object.fromEntries((ids || []).map((id) => [id, new Element()]));
  let fetchCalls = 0;
  const document = {
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => new Element(tag),
    createTextNode: (text) => ({ textContent: String(text) }),
    createDocumentFragment: () => new Element('#fragment'),
    querySelectorAll: () => [],
    addEventListener() {},
  };
  const fetch = async () => {
    fetchCalls++;
    if (fetchError) throw fetchError;
    return { ok: httpOk, json: async () => payload };
  };
  class FormDataMock {
    constructor(form) { this.form = form; }
    get(name) {
      const ids = { title: 'issueTitle', description: 'issueDescription', location: 'issueLocation', category: 'issueCategory' };
      if (name === 'title') return elements[ids.title]?.value || 'عنوان تجريبي';
      if (name === 'description') return elements[ids.description]?.value || 'وصف تجريبي';
      if (name === 'location') return elements[ids.location]?.value || '';
      if (name === 'category') return elements[ids.category]?.value || '';
      return '';
    }
  }
  const context = { document, fetch, FormData: FormDataMock, Intl, Date, Number, Set, Array, Error, Promise, Math, JSON, window: { matchMedia: () => ({ matches: false }) } };
  vm.runInNewContext(read(filename), context, { filename });
  return new Promise((resolve) => setImmediate(() => resolve({ elements, fetchCalls, context })));
}
const newsItem = (overrides = {}) => ({
  published: true, date: '2026-11-30', category: 'إعلان',
  title: 'خبر تجريبي', summary: 'ملخص تجريبي', ...overrides,
});

test('news: no-op when target container is absent', async () => {
  const result = await runScript('news.js', { ids: [], payload: [newsItem()] });
  assert.equal(result.fetchCalls, 0);
});
test('news: displays only valid published items in descending date order', async () => {
  const result = await runScript('news.js', { ids: ['newsList'], payload: [
    newsItem({ title: 'الأقدم', date: '2026-11-01' }),
    newsItem({ title: 'غير منشور', published: false }),
    newsItem({ title: 'الأحدث', date: '2026-11-30' }),
    newsItem({ title: 'تاريخ غير صالح', date: '2026-02-31' }),
  ] });
  const text = result.elements.newsList.textContent;
  assert.ok(text.indexOf('الأحدث') < text.indexOf('الأقدم'));
  assert.ok(!text.includes('غير منشور'));
  assert.ok(!text.includes('تاريخ غير صالح'));
});
test('news: rejects invalid title, summary and category lengths', async () => {
  const result = await runScript('news.js', { ids: ['newsList'], payload: [
    newsItem({ title: '   ' }), newsItem({ summary: 'x'.repeat(701) }),
    newsItem({ category: 'x'.repeat(51) }),
  ] });
  assert.match(result.elements.newsList.textContent, /لا توجد أخبار منشورة/);
});
test('news: renders untrusted text as text, not HTML', async () => {
  const result = await runScript('news.js', { ids: ['newsList'], payload: [newsItem({ title: '<img src=x onerror=alert(1)>' })] });
  assert.match(result.elements.newsList.textContent, /<img src=x onerror=alert\(1\)>/);
  assert.equal(result.elements.newsList.children[0].children[0].children[1].tagName, 'H3');
});
test('news: handles HTTP and network failures with a safe message', async () => {
  const http = await runScript('news.js', { ids: ['newsList'], httpOk: false });
  const network = await runScript('news.js', { ids: ['newsList'], fetchError: new Error('offline') });
  assert.match(http.elements.newsList.textContent, /تعذّر تحميل الأخبار/);
  assert.match(network.elements.newsList.textContent, /تعذّر تحميل الأخبار/);
});

test('survey: no-op when either target node is absent', async () => {
  const result = await runScript('survey-results.js', { ids: ['surveyResultsStatus'] });
  assert.equal(result.fetchCalls, 0);
});
test('survey: not_connected state remains private and displays no results', async () => {
  const result = await runScript('survey-results.js', { ids: ['surveyResultsStatus', 'surveyResultsContent'], payload: {
    status: 'not_connected', responseCount: null, period: { from: null, to: null }, categories: [],
  } });
  assert.match(result.elements.surveyResultsContent.textContent, /لا توجد نتائج منشورة/);
  assert.equal(result.elements.surveyResultsStatus.textContent, 'غير متصل');
});
test('survey: renders valid aggregate counts and valid date period', async () => {
  const result = await runScript('survey-results.js', { ids: ['surveyResultsStatus', 'surveyResultsContent'], payload: {
    status: 'published', privacyReview: 'clear', suppressedCategories: false, responseCount: 10,
    period: { from: '2026-11-01', to: '2026-11-30' },
    categories: [{ label: 'النظافة', count: 5 }, { label: 'الإنارة', count: 3 }],
  } });
  assert.equal(result.elements.surveyResultsStatus.textContent, 'نتائج مجمعة');
  assert.match(result.elements.surveyResultsContent.textContent, /50/);
  assert.match(result.elements.surveyResultsContent.textContent, /2026-11-01/);
});
test('survey: rejects unpublished, too-small and structurally invalid summaries', async () => {
  for (const payload of [
    { status: 'not_connected', responseCount: 10, categories: [{ label: 'أ', count: 5 }] },
    { status: 'published', privacyReview: 'clear', suppressedCategories: false, responseCount: 2, categories: [{ label: 'أ', count: 2 }] },
    { status: 'published', privacyReview: 'clear', suppressedCategories: false, responseCount: 10, categories: 'bad' },
  ]) {
    const result = await runScript('survey-results.js', { ids: ['surveyResultsStatus', 'surveyResultsContent'], payload });
    assert.match(result.elements.surveyResultsContent.textContent, /لا توجد نتائج منشورة/);
  }
});
test('survey: requires privacy clearance and suppresses summaries with rare or invalid categories', async () => {
  const base = {
    status: 'published', privacyReview: 'clear', suppressedCategories: false,
    responseCount: 10, categories: [{ label: 'النظافة', count: 5 }, { label: 'الإنارة', count: 3 }],
  };
  const cases = [
    { ...base, privacyReview: 'pending' },
    { ...base, suppressedCategories: true },
    { ...base, categories: [{ label: 'نادرة', count: 2 }, { label: 'ظاهرة', count: 4 }] },
    { ...base, categories: [{ label: 'ظاهرة', count: 4 }, { label: ' ظاهرة ', count: 3 }] },
    { ...base, categories: [{ label: 'عدد أكبر من الإجمالي', count: 11 }] },
    { ...base, categories: [{ label: 'x'.repeat(81), count: 4 }] },
  ];

  for (const payload of cases) {
    const result = await runScript('survey-results.js', {
      ids: ['surveyResultsStatus', 'surveyResultsContent'], payload,
    });
    assert.match(result.elements.surveyResultsContent.textContent, /لا توجد نتائج منشورة/);
    assert.ok(!result.elements.surveyResultsContent.textContent.includes('النظافة'));
    assert.ok(!result.elements.surveyResultsContent.textContent.includes('ظاهرة'));
    assert.notEqual(result.elements.surveyResultsStatus.textContent, 'نتائج مجمعة');
  }

  const suppressed = await runScript('survey-results.js', {
    ids: ['surveyResultsStatus', 'surveyResultsContent'],
    payload: { ...base, suppressedCategories: true },
  });
  assert.equal(suppressed.elements.surveyResultsStatus.textContent, 'محمي للخصوصية');
});
test('survey: ignores invalid periods and safely renders labels as text', async () => {
  const result = await runScript('survey-results.js', { ids: ['surveyResultsStatus', 'surveyResultsContent'], payload: {
    status: 'published', privacyReview: 'clear', suppressedCategories: false, responseCount: 3, period: { from: '2026-02-31', to: '2026-01-01' },
    categories: [{ label: '<svg onload=alert(1)>', count: 3 }],
  } });
  assert.ok(!result.elements.surveyResultsContent.textContent.includes('الفترة:'));
  assert.match(result.elements.surveyResultsContent.textContent, /<svg onload=alert\(1\)>/);
});
test('survey: handles feed failures safely', async () => {
  const result = await runScript('survey-results.js', { ids: ['surveyResultsStatus', 'surveyResultsContent'], httpOk: false });
  assert.match(result.elements.surveyResultsContent.textContent, /تعذر تحميل الملخص/);
});

test('public page: issue CTA and experimental sections are connected', () => {
  const html = read('index.html');
  assert.match(html, /href="#submit-issue"[^>]*>سجّل انشغالك/);
  assert.match(html, /id="issueForm"/);
  assert.match(html, /id="trackingForm"/);
  assert.match(html, /id="issueFormStatus"/);
  assert.match(html, /id="trackingStatus"/);
  assert.match(html, /href="https:\/\/forms\.gle\/7Urq2sMsp8pBR7FRA"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /مشاركة تجريبية|انشغالات للمعاينة|تمت معالجتها تجريبياً|قيد المتابعة تجريبياً/);
  assert.doesNotMatch(html, /id="surveyUnavailableButton"|id="surveyFormStatus"/);
});
test('public page: issue categories are keyboard-accessible buttons', () => {
  const html = read('index.html');
  const categoryButtons = html.match(/<button class="issue-card" type="button" data-category=/g) || [];
  assert.equal(categoryButtons.length, 12);
  assert.match(html, /class="issue-card-action">اختيار المجال/);
});
test('public page: services guide exposes verified status for each service card', () => {
  const html = read('index.html');
  const serviceCards = html.match(/<article class="service-card">/g) || [];
  const serviceStatuses = html.match(/class="service-status"/g) || [];
  assert.equal(serviceCards.length, 4);
  assert.equal(serviceStatuses.length, 4);
  assert.match(html, /لا يتضمن هذا الإصدار أسماء أو أرقام اتصال غير متحقق منها/);
});
test('experimental issue flow: does not call a backend or persist data', () => {
  const script = read('app.js');
  assert.doesNotMatch(script, /\bfetch\s*\(/);
  assert.doesNotMatch(script, /\blocalStorage\b|\bsessionStorage\b/);
  assert.match(script, /event\.preventDefault\(\)/);
  assert.match(script, /textContent/);
  assert.match(script, /DEMO-001/);
});
test('issue payload joins fields with real line breaks', () => {
  const script = read('app.js');
  assert.match(script, /\.join\("\\n"\)/);
});

test('experimental issue flow: every newly generated reference is registered for session tracking', () => {
  const script = read('app.js');
  assert.match(script, /demoTrackingData\[reference\]\s*=\s*\{/);
  assert.match(script, /جرّب مرجعاً أنشأته للتو أو DEMO-001 أو DEMO-002 أو DEMO-003/);
  assert.match(script, /تختفي الإحالات المنشأة عند إعادة تحميل الصفحة/);
  assert.match(script, /let nextDemoNumber = 9/);
});

test('experimental tracking: accepts valid records and rejects inherited or unknown references behaviorally', async () => {
  const result = await runScript('app.js', {
    ids: ['issueForm', 'issueCategory', 'issueFormStatus', 'trackingForm', 'trackingReference', 'trackingStatus'],
  });
  const { elements } = result;
  const submit = (id) => elements[id].listeners.submit({ preventDefault() {} });

  elements.trackingReference.value = 'demo-001';
  submit('trackingForm');
  assert.match(elements.trackingStatus.textContent, /DEMO-001 · قيد المراجعة/);
  assert.match(elements.trackingStatus.textContent, /لا تمثل هذه النتيجة بلاغاً حقيقياً/);

  for (const reference of ['toString', 'constructor', '__proto__', 'DEMO-999']) {
    elements.trackingReference.value = reference;
    submit('trackingForm');
    assert.match(elements.trackingStatus.textContent, /المرجع غير موجود في المعاينة/);
  }

  elements.issueCategory.value = 'النظافة والنفايات';
  submit('issueForm');
  assert.match(elements.issueFormStatus.textContent, /المرجع التجريبي DEMO-009/);
  assert.match(elements.issueFormStatus.textContent, /لم يُرسل الطلب إلى Apps Script ولم تُحفظ أي بيانات/);

  elements.trackingReference.value = 'DEMO-009';
  submit('trackingForm');
  assert.match(elements.trackingStatus.textContent, /DEMO-009 · قيد المراجعة/);
  assert.match(elements.trackingStatus.textContent, /النظافة والنفايات/);

  submit('issueForm');
  assert.match(elements.issueFormStatus.textContent, /المرجع التجريبي DEMO-010/);
});

test('public survey entry: uses the approved Google Forms share link and no obsolete demo handler', () => {
  const html = read('index.html');
  const script = read('app.js');
  assert.match(html, /https:\/\/forms\.gle\/7Urq2sMsp8pBR7FRA/);
  assert.match(html, /استبيان السكان · 16 سؤالاً/);
  assert.doesNotMatch(script, /surveyUnavailableButton|surveyFormStatus|الاستبيان غير متصل بعد/);
  assert.doesNotMatch(html, /<form[^>]*id="participationForm"/);
});
