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
  const nav = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(nav).toBeVisible();
  await expect(page.getByRole('button', { name: 'إغلاق القائمة' })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(page.getByRole('button', { name: 'فتح القائمة' })).toBeFocused();
});

test('skip link moves keyboard users to main content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'تجاوز إلى المحتوى' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('complaints page keeps submission disabled and states that no data is sent', async ({ page }) => {
  await page.goto('/complaints.html');
  await expect(page.getByText('استقبال البلاغات غير مفعّل حالياً')).toBeVisible();
  await expect(page.getByRole('button', { name: 'استقبال البلاغات قيد التفعيل' })).toBeDisabled();
  await expect(page.locator('#category')).toBeDisabled();
  await expect(page.getByText(/لن يتم حفظ أي محتوى أو إرساله/)).toBeVisible();
});

test('public page has no serious or critical automated accessibility violations', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => ['serious', 'critical'].includes(item.impact));
  expect(serious, JSON.stringify(serious.map(item => ({ id: item.id, help: item.help, nodes: item.nodes.length })), null, 2)).toEqual([]);
});
