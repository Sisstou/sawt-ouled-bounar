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

test('public page: simple first-release navigation and sections are present', () => {
  const html = read('index.html');
  assert.match(html, /href="#home">الرئيسية/);
  assert.match(html, /href="#priorities">أولويات الحي/);
  assert.match(html, /href="#participate">الاستبيان/);
  assert.match(html, /href="#about">عن المبادرة/);
  assert.match(html, /id="priorities"/);
  assert.match(html, /id="participate"/);
  assert.match(html, /id="about"/);
  assert.doesNotMatch(html, /id="issueForm"|id="trackingForm"|id="newsList"|id="surveyResultsContent"/);
  assert.doesNotMatch(html, /turnstile|محاكاة الإرسال|متابعة تجريبية/);
});

test('public page: priority topics are informational cards, not fake submission controls', () => {
  const html = read('index.html');
  const cards = html.match(/<article class="issue-card">/g) || [];
  assert.equal(cards.length, 12);
  assert.doesNotMatch(html, /<button class="issue-card"|data-category=/);
  assert.match(html, /ليست بلاغات مسجلة أو شكاوى قيد المعالجة/);
});

test('public page: service directory is marked pending and contains no unverified listings', () => {
  const html = read('index.html');
  assert.match(html, /id="services"/);
  assert.match(html, /دليل الخدمات/);
  assert.match(html, /لم تُنشر إدراجات بعد/);
  assert.doesNotMatch(html, /<article class="service-card"|مؤشرات الحي|أخبار وإعلانات الحي/);
});

test('public navigation script: handles mobile menu and current year without demo forms', async () => {
  const result = await runScript('app.js', { ids: ['menuToggle', 'mainNav', 'year'] });
  assert.equal(result.fetchCalls, 0);
  assert.doesNotMatch(read('app.js'), /issueForm|trackingForm|DEMO-00|localStorage|sessionStorage|fetch\s*\(/);
  assert.match(read('app.js'), /setMenuOpen/);
  assert.match(read('app.js'), /new Date\(\)\.getFullYear/);
});

test('public survey entry: uses the approved Google Forms share link and no obsolete demo handler', () => {
  const html = read('index.html');
  const script = read('app.js');
  assert.match(html, /https:\/\/forms\.gle\/7Urq2sMsp8pBR7FRA/);
  assert.match(html, /استبيان السكان · 16 سؤالاً/);
  assert.doesNotMatch(script, /surveyUnavailableButton|surveyFormStatus|الاستبيان غير متصل بعد/);
  assert.doesNotMatch(html, /<form[^>]*id="participationForm"/);
});
