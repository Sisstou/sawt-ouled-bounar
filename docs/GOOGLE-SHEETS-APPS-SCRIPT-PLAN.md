# Google Sheets + Apps Script: implementation and security plan

## Approved architecture

The community issue intake will use a private Google Spreadsheet as its data store and a Google Apps Script web app as the server-side intake endpoint. Cloudflare Turnstile will be an additional anti-automation signal. Supabase is not part of this intake path.

This document describes a preparation plan only. It does not activate a live endpoint, change Google or Cloudflare settings, or authorize collection of real reports.

## Current verified boundaries

- The public issue form in `index.html` is a local demonstration; `app.js` generates in-memory `DEMO-###` references and does not call a backend or persist data.
- The tracking form is also demonstration-only and uses in-memory records.
- `admin.html` and `admin.js` use sample records. They have no authentication and must not be used to view or manage real reports.
- The Google Forms resident survey is a separate workflow. Its response spreadsheet remains private; the public site consumes only manually reviewed aggregate JSON.
- The Apps Script code shared for review is incomplete in the available excerpt. Its final error-handling and `safeCell` implementation have not been verified.
- The Spreadsheet ID in that excerpt differs from the ID in the previously shared Sheets URL. No script execution or write operation is permitted until the owner confirms the intended spreadsheet URL and the complete script is reviewed.

## Proposed intake contract

The form and Apps Script must agree on one contract before integration. The current HTML form includes a title and approximate location, while the reviewed Apps Script excerpt accepts category, description, optional name and phone, and a Turnstile token. Do not silently discard the title or location.

Proposed stored fields, subject to confirming the actual sheet and existing headers:

1. Reference
2. Submitted at
3. Category
4. Title
5. Description
6. Approximate location (optional)
7. Name (optional)
8. Phone (optional)
9. Status

The Apps Script header list, row write order, and spreadsheet header row must be updated together. Never modify the existing spreadsheet until its ID and current structure are verified.

The browser should send a form-encoded `payload` field if the endpoint continues reading `e.parameter.payload`. Sending raw JSON would not satisfy that contract. The client must display a success reference only after receiving a valid success response.

## Server-side security requirements

- Keep the spreadsheet private. Do not publish it, embed its ID in public JavaScript, or expose a public endpoint that returns report rows.
- Keep the Turnstile secret only in Apps Script Script Properties. Never place it in the repository or browser code.
- Verify Turnstile server-side using Cloudflare Siteverify. Check the response structure and success flag; also validate the expected hostname (the deployed GitHub Pages hostname) and any configured action. Handle HTTP errors and invalid JSON as failures.
- Treat Turnstile as one anti-automation layer, not rate limiting or proof of a person's identity. Add conservative abuse controls and operational monitoring before real launch.
- Validate category against a server-side allowlist. Enforce maximum lengths and required fields on the server, regardless of browser validation.
- Sanitize spreadsheet-bound strings against formula injection (including values beginning with `=`, `+`, `-`, or `@`, and control characters). Preserve the original user text only where safe and appropriate.
- Use a script lock around the append operation and release it in a `finally` block. Return generic errors to the browser; do not expose stack traces, spreadsheet IDs, or secret configuration.
- Generate unpredictable references on the server. Do not accept a client-provided reference or status.
- Avoid duplicate submission on the client and consider a server-side replay/abuse strategy. A honeypot alone is insufficient.
- Do not add a public GET method that returns report records, names, phone numbers, descriptions, or location details. A health response, if retained, must disclose no private data.
- Do not rely on hidden buttons, `noindex`, or an unguessable URL as authentication.

## Administration and privacy

For the first release, keep administration inside the private Google account and the private Spreadsheet interface. The current static `admin.html` is not an authenticated admin application and must remain demo-only. Do not connect it directly to the sheet or expose a read API.

Any future web-based admin console requires a separately designed and tested authentication boundary. Apps Script identity methods and deployment access modes must be verified for the actual consumer Google account before they are treated as authorization. Do not assume that `Session.getActiveUser().getEmail()` is always populated or that an "anyone" deployment identifies the caller.

Public statistics must be reviewed aggregates only. Suppress groups smaller than three and prevent differencing through successive filters or query combinations. Never publish raw report text, names, phone numbers, or precise locations.

## Required gates before launch

1. Confirm the exact spreadsheet URL/ID and inspect the current sheet headers.
2. Obtain and review the complete `Code.gs`, including `catch`, lock release, `safeCell`, and all helper functions.
3. Finalize the form-to-server payload and nine-column (or explicitly revised) schema.
4. Test Turnstile hostname/action validation and failure cases.
5. Test malformed payloads, invalid categories, oversized fields, formula-like strings, missing secrets, network errors, duplicate submissions, and concurrent writes using test data only.
6. Verify the spreadsheet remains private and that no endpoint can read report rows.
7. Keep public form submission disabled until the owner explicitly approves deployment and a controlled end-to-end test.
8. Do not merge this pull request or deploy the live intake as part of this preparation.

## Out of scope

- No Supabase, SQL, RLS, Storage, or authentication changes.
- No edits to Google Sheets, Apps Script, or Cloudflare settings.
- No real submissions, public endpoint deployment, or publication.
- No merge to `main` or to the existing `development/community-platform` branch.
