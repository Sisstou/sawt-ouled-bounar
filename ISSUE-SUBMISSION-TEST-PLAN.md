# Issue Submission Integration Test Plan

## Scope and safety boundary

This plan covers the first release's text-only issue submission flow for the Sawt Ouled Bounar website.

- Target branch: `development/community-platform`.
- The public website remains in demo mode.
- Do not change `main`, publish a production release, or enable real submissions as part of these tests.
- Do not send test POST requests to the currently configured Apps Script `/exec` endpoint: its current handler can append a row to the connected spreadsheet.
- Do not use real names, phone numbers, precise home addresses, or real incident details.
- Do not place Turnstile secret keys, access tokens, or spreadsheet credentials in this repository.
- The production spreadsheet and its permissions must remain unchanged.

## Current verified state

- The browser displays the Cloudflare Turnstile widget on the Vercel preview.
- The current front-end configuration is `mode: "demo"` with an empty `webAppUrl`.
- The current submit handler performs local validation and does not send a network request.
- The Apps Script handler expects a form parameter named `payload` containing JSON. The website integration must match this contract or be changed only after an explicit review.
- A successful Turnstile challenge in the browser does not prove server-side token verification.

## Required isolated test environment

Before any end-to-end POST test, prepare all of the following separately from production:

1. A dedicated test Google Spreadsheet, owned by the project administrator, with a clearly labelled test-only tab.
2. A separate copy of the Apps Script project deployed as a test Web App and connected only to that test spreadsheet.
3. Test-only Script Properties, including the Turnstile secret for the preview hostname. Never copy secrets into source files or GitHub.
4. A test deployment URL stored only in an approved deployment configuration; do not put it in the public website until the endpoint review is complete.
5. A clear way to inspect test rows and Apps Script execution logs without granting public access to the spreadsheet.

If the separate spreadsheet and script have not been created and verified, stop before POST testing.

## Contract checks

Confirm the website payload and Apps Script handler agree on:

- `category`: one value from the approved category list.
- `description`: title, description, and optional approximate location combined within the server-side length limit.
- `name` and `phone`: blank unless a separately approved product decision changes this.
- `turnstileToken`: the browser-issued token, verified server-side with Cloudflare.
- `website`: honeypot field; any non-empty value must be rejected.
- `payload`: JSON string passed using the request encoding expected by Apps Script.

The server must independently validate every field. Client-side validation is not a security boundary.

## Test sequence

Run these checks only against the isolated test deployment and test spreadsheet:

1. **GET readiness:** confirm the test Web App returns its expected ready response.
2. **Valid synthetic submission:** submit a clearly artificial report and confirm exactly one row is added to the test tab.
3. **Turnstile missing:** reject the request and add no row.
4. **Turnstile invalid or expired:** reject the request and add no row.
5. **Honeypot populated:** reject the request and add no row.
6. **Invalid category:** reject the request and add no row.
7. **Empty or overlong description:** reject the request and add no row.
8. **Formula-like input:** confirm spreadsheet-safe handling prevents a value from being interpreted as a formula.
9. **Concurrent requests:** confirm locking prevents row collisions or partial writes.
10. **Response handling:** confirm the browser can read the actual response and displays success only after the server confirms the write. Do not use `no-cors` or treat an opaque response as success.
11. **Privacy check:** confirm no personal data is included in public pages, logs exposed to visitors, or client-side tracking data.
12. **Regression:** confirm the public preview remains in demo mode and the test endpoint is not called by default.

## Acceptance criteria

The integration is not ready for production until:

- All negative tests are rejected server-side with zero rows written.
- The valid synthetic test creates exactly one test row.
- The browser receives a readable, trustworthy success response.
- Turnstile server-side verification is confirmed.
- Spreadsheet access remains restricted to the administrator.
- The front-end remains demo-only until a separate production approval is given.
- A reviewer has checked the complete request/response flow and deployment settings.

## Current status

**BLOCKED before end-to-end POST testing.** The isolated test spreadsheet and isolated Apps Script deployment still need to be created and verified. The current production-connected endpoint must not be used for test writes.
