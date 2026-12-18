'use strict';
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

test('home page renders Arabic RTL content and key sections on mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#priorities')).toBeVisible();
  await expect(page.locator('#participate')).toBeVisible();
  await expect(page.locator('#about')).toBeVisible();
  expect(await page.locator('body').evaluate(el => el.scrollWidth <= window.innerWidth)).toBeTruthy();
});

test('mobile navigation opens, closes on Escape and updates accessible state', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'فتح القائمة' });
  const nav = page.locator('#mainNav');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(nav).toBeVisible();
  await expect(page.getByRole('button', { name: 'إغلاق القائمة' })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(page.getByRole('button', { name: 'فتح القائمة' })).toBeFocused();
});

test('mobile navigation closes when clicking outside its controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'فتح القائمة' }).click();
  await expect(page.locator('#mainNav')).toBeVisible();
  // Click the hero area below the sticky header and its expanded navigation panel.
  await page.mouse.click(12, 500);
  await expect(page.locator('#mainNav')).toBeHidden();
  await expect(page.locator('#menuToggle')).toHaveAttribute('aria-expanded', 'false');
});

test('mobile navigation resets its state when switching to desktop and back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.locator('#menuToggle');
  const nav = page.locator('#mainNav');
  await toggle.click();
  await expect(nav).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(nav).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('services directory shows a verified empty state without invented listings', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'خدمات محلية موثّقة للسكان' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'لم تُنشر إدراجات بعد' })).toBeVisible();
  await expect(page.locator('#services .service-card')).toHaveCount(0);
  await expect(page.locator('#services a[href^="mailto:"]')).toHaveAttribute('href', 'mailto:cityouledbounar@gmail.com');
});

test('skip link moves keyboard users to main content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'تجاوز إلى المحتوى' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('complaints page is a local-only prototype and never submits data', async ({ page }) => {
  const outbound = [];
  page.on('request', request => {
    if (!['document', 'stylesheet', 'script'].includes(request.resourceType())) outbound.push(request.url());
  });
  await page.goto('/complaints.html');
  await expect(page.getByText(/استقبال البلاغات الحقيقية غير مفعّل/)).toBeVisible();
  await expect(page.locator('#category')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'تجربة تأكيد النموذج' })).toBeEnabled();
  await expect(page.getByText(/لا يوجد إرسال فعلي، ولا رقم متابعة/)).toBeVisible();

  await page.locator('#category').selectOption({ label: 'النظافة والنفايات' });
  await page.locator('#description').fill('توجد مشكلة متكررة في رفع النفايات بأحد المواقع العامة في الحي.');
  await page.locator('#privacyConfirm').check();
  await page.getByRole('button', { name: 'تجربة تأكيد النموذج' }).click();

  await expect(page.locator('#demoStatus')).toContainText(/لم يُرسل البلاغ ولم يُحفظ أي نص/);
  expect(outbound).toEqual([]);
});

test('public page has no serious or critical automated accessibility violations', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => ['serious', 'critical'].includes(item.impact));
  expect(serious, JSON.stringify(serious.map(item => ({ id: item.id, help: item.help, nodes: item.nodes.length })), null, 2)).toEqual([]);
});

test('responsive layouts have no horizontal overflow at common phone, tablet and desktop widths', async ({ page }) => {
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(dimensions.document, `document overflow at ${width}px: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(width);
    expect(dimensions.body, `body overflow at ${width}px: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(width);
  }
});

test('all in-page navigation links resolve to an existing section', async ({ page }) => {
  await page.goto('/');
  const hashes = await page.locator('#mainNav a[href^="#"]').evaluateAll(links =>
    links.map(link => link.getAttribute('href').slice(1))
  );
  expect(hashes.length).toBeGreaterThan(0);
  for (const id of hashes) {
    await expect(page.locator(`#${id}`), `missing navigation target #${id}`).toHaveCount(1);
  }
});

test('survey opens a separate tab with safe external-link attributes', async ({ page }) => {
  await page.goto('/');
  const survey = page.getByRole('link', { name: /فتح الاستبيان والمشاركة/ });
  await expect(survey).toHaveAttribute('target', '_blank');
  await expect(survey).toHaveAttribute('rel', /noopener/);
  await expect(survey).toHaveAttribute('rel', /noreferrer/);
  await expect(survey).toHaveAttribute('href', /^https:\/\/forms\.gle\//);
});

test('complaints page has no serious or critical automated accessibility violations', async ({ page }) => {
  await page.goto('/complaints.html');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => ['serious', 'critical'].includes(item.impact));
  expect(serious, JSON.stringify(serious.map(item => ({ id: item.id, help: item.help, nodes: item.nodes.length })), null, 2)).toEqual([]);
});
