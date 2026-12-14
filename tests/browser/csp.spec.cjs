'use strict';
const { test, expect } = require('@playwright/test');

const pages = ['/index.html', '/complaints.html', '/admin.html', '/turnstile-test.html'];
const cspConsolePattern = /content security policy|violates? .*directive|refused to (load|execute|apply|frame)|securitypolicyviolation/i;
const googleFontHosts = ['fonts.googleapis.com', 'fonts.gstatic.com'];

test('all HTML pages load without Content Security Policy violations', async ({ page }, testInfo) => {
  const consoleViolations = [];
  const failedGoogleFontRequests = [];

  await page.addInitScript(() => {
    window.__cspViolations = [];
    window.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push({
        directive: event.effectiveDirective,
        blockedURI: event.blockedURI,
        disposition: event.disposition
      });
    });
  });

  page.on('console', (message) => {
    if (message.type() === 'error' && cspConsolePattern.test(message.text())) consoleViolations.push(message.text());
  });
  page.on('requestfailed', (request) => {
    const url = new URL(request.url());
    if (googleFontHosts.includes(url.hostname)) failedGoogleFontRequests.push(request.url());
  });

  for (const route of pages) {
    const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
    expect(response, `No response for ${route}`).not.toBeNull();
    expect(response.status(), `Unexpected HTTP status for ${route}`).toBe(200);
    expect(response.headers()['content-security-policy'], `Missing CSP for ${route}`).toBeTruthy();
    await page.waitForTimeout(1200);

    const violations = await page.evaluate(() => window.__cspViolations || []);
    expect(violations, `CSP event violations on ${route}`).toEqual([]);
    expect(consoleViolations, `CSP console errors on ${route}`).toEqual([]);
    consoleViolations.length = 0;
  }

  if (failedGoogleFontRequests.length) {
    await testInfo.attach('google-font-network-unavailable', {
      body: Buffer.from(`Google Fonts requests failed at the network layer and were not treated as CSP violations:\n${[...new Set(failedGoogleFontRequests)].join('\n')}`),
      contentType: 'text/plain'
    });
    testInfo.annotations.push({
      type: 'network-skip',
      description: `Google Fonts unavailable from this CI environment: ${[...new Set(failedGoogleFontRequests)].length} request(s). CSP enforcement was still checked.`
    });
  }
});
