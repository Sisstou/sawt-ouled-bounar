'use strict';
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

test('admin preview is clearly marked as demo and has no real sign-in', async ({ page }) => {
  await page.goto('/admin.html');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('نسخة تجريبية ببيانات افتراضية فقط')).toBeVisible();
  await expect(page.getByText('لا يوجد تسجيل دخول أو اتصال بقاعدة بيانات')).toBeVisible();
  await expect(page.locator('#view-reports .sample-tag')).toHaveText('لا توجد بلاغات حقيقية');
});

test('reports can be searched, filtered by category and status, and sorted by date', async ({ page }) => {
  await page.goto('/admin.html');
  await page.locator('#view-overview [data-open="reports"]').click();

  const rows = page.locator('#reportRows tr');
  await expect(rows).toHaveCount(8);

  await page.locator('#categoryFilter').selectOption('مياه الشرب');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('DEMO-004');

  await page.locator('#categoryFilter').selectOption('all');
  await page.locator('#statusFilter').selectOption('new');
  await expect(rows).toHaveCount(2);

  await page.locator('#statusFilter').selectOption('all');
  await page.locator('#dateSort').selectOption('oldest');
  await expect(rows.first()).toContainText('DEMO-008');

  await page.locator('#reportSearch').fill('DEMO-003');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('الكهرباء والإنارة');
});

test('status changes are local to the preview and reset after reload', async ({ page }) => {
  await page.goto('/admin.html');
  await page.locator('#view-overview [data-open="reports"]').click();
  const firstRow = page.locator('#reportRows tr').filter({ hasText: 'DEMO-001' });
  await expect(firstRow).toContainText('جديد');
  await firstRow.getByRole('button', { name: 'تغيير الحالة' }).click();
  await expect(page.locator('#actionAnnouncement')).toContainText('التغيير محلي وغير محفوظ');
  await expect(page.locator('#reportRows tr').filter({ hasText: 'DEMO-001' })).toContainText('قيد المراجعة');

  await page.reload();
  await page.locator('#view-overview [data-open="reports"]').click();
  await expect(page.locator('#reportRows tr').filter({ hasText: 'DEMO-001' })).toContainText('جديد');
});

test('mobile admin navigation opens and closes accessibly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin.html');
  const toggle = page.getByRole('button', { name: 'فتح قائمة الإدارة' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  await expect(page.getByRole('button', { name: 'إغلاق قائمة الإدارة' })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
  await expect(page.getByRole('button', { name: 'فتح قائمة الإدارة' })).toBeFocused();
});

test('every admin section has no automated WCAG 2.1 A/AA or 2.1 AA violations', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/admin.html');

  const sections = [
    { view: 'overview', title: 'نظرة عامة' },
    { view: 'reports', title: 'إدارة الانشغالات' },
    { view: 'analytics', title: 'الإحصائيات والتحليل' },
    { view: 'directory', title: 'دليل الخدمات' }
  ];

  for (const section of sections) {
    await page.locator('.nav-item[data-view="' + section.view + '"]').click();
    await expect(page.locator('#view-' + section.view)).toBeVisible();
    await expect(page.locator('#pageTitle')).toHaveText(section.title);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    expect(
      results.violations,
      'WCAG 2.1 A/AA violations in admin section: ' + section.view
    ).toEqual([]);
  }
});
