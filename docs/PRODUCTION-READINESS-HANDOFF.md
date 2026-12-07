# Production Readiness Handoff

This document records the work completed in the repository and the items that still require a local runtime, deployment access, production data, or third-party credentials.

## Changes committed in this branch

- New quotation references use 96 bits of cryptographic randomness. Public quote pages and public quote APIs reject the older short sequential reference format.
- Public quotation API responses omit customer phone numbers, email addresses, customer database IDs, top-level internal admin notes, and private revision notes.
- Production admin authentication no longer falls back to known development passcodes or signing secrets. Production requires `ADMIN_PASSCODE` (at least 16 characters) and `ADMIN_SESSION_SECRET` (at least 32 characters).
- Admin passcode comparison uses fixed-length SHA-256 digests and `timingSafeEqual`.
- Admin session cookies are HttpOnly, SameSite=Strict, and Secure in production.
- Admin login has a process-local fallback throttle: five failed attempts in a 15-minute window trigger a 15-minute lockout.
- One-time service catalogues receive an independent "Additional Revision Round" option at ₹750 per round, with quantity up to 10. The option is inserted idempotently so existing SQLite databases receive it when the catalogue is loaded.
- Curated package preview totals now include the add-ons that will actually be applied to the cart.
- Regression tests cover the new public reference format, public quotation privacy, revision add-ons, admin login throttling, existing pricing rules, dependencies, and quotation snapshot immutability.
- Dependency audit remediation is applied: the repository overrides PostCSS to a patched 8.5 release, upgrades Vitest to the fixed 4.1 line, and upgrades Zod to the fixed 4.x line. CI runs `npm audit --audit-level=moderate` and commits the refreshed lockfile only after tests and the production build pass.

## Items requiring owner or hosting access

### 1. Test suite, dependency audit, and production build

A GitHub Actions run on this branch completed successfully with:
- `npm install` using the regenerated lockfile
- `npm audit --audit-level=moderate` (no advisories at or above moderate severity)
- `npm test` (all automated tests passed)
- `npm run build` (production build passed)

The resulting `package-lock.json` was committed to this branch. The workflow has since been tightened to use `npm ci`, read-only repository permissions, and the committed lockfile; the updated workflow is being checked separately.

Run from a clean checkout using Node.js 22 or another version explicitly verified to support the built-in `node:sqlite` module used by this application:

```bash
npm ci
npm audit --audit-level=moderate
npm test
npm run build
npm start
```

The commands above can be repeated locally. A successful CI build does not replace production deployment smoke tests or a backup/restore test against the actual hosting environment.

### 2. Configure production secrets

Set these values in the hosting provider's encrypted environment/secrets panel. Do not commit real secrets or place them in a public repository.

Generate values locally, for example:

```bash
openssl rand -base64 24
openssl rand -hex 32
```

Use the first value for `ADMIN_PASSCODE` and the second for `ADMIN_SESSION_SECRET`.

Production requirements:
- `ADMIN_PASSCODE`: at least 16 characters.
- `ADMIN_SESSION_SECRET`: at least 32 characters.
- `NODE_ENV=production`.
- Ensure the deployed site uses HTTPS. The admin session cookie is marked Secure in production.
- Rotate both credentials if they were ever used with the previous development defaults.

The development-only fallback passcode remains `studio2026` when `NODE_ENV` is not `production`. It must never be used on a public production deployment.

### 3. Upgrade login throttling for multi-instance hosting

The application now has an in-process login throttle. It protects a single long-lived Node process, but in-memory counters are not shared across serverless functions, containers, or multiple application instances, and they reset when a process restarts.

Before exposing the admin login on a multi-instance or serverless deployment, also configure a shared rate limiter at the reverse proxy, CDN/WAF, or Redis-backed service. Limit attempts by trusted client IP and consider a separate global threshold. Configure the proxy to set a trustworthy client IP header; do not blindly trust user-supplied forwarding headers.

### 4. Confirm database persistence and backup strategy

The application currently uses SQLite through Node's built-in `node:sqlite` module and stores its database at `DATABASE_PATH` (default: `./data/quotation-engine.db`).

For a single-instance VPS/container:
- Mount `data/` on durable persistent storage.
- Ensure the Node process can write to that directory.
- Back up the database file using a SQLite-safe backup procedure.
- Test restoring a backup before launch.
- Do not deploy on an ephemeral filesystem.

For serverless or horizontally scaled hosting, migrate to a shared managed database such as PostgreSQL before launch. All application instances must use the same persistent database. The current SQLite adapter is not a multi-instance database architecture.

### 5. Handle legacy quotation references

Earlier versions generated short sequential references such as `QT-202612-0101`. Public quote pages and public quote APIs now intentionally reject that legacy pattern because it is enumerable.

- Existing legacy quotations remain in the admin database and should still be available to the admin workspace.
- Their old public links will no longer open.
- If there are existing customer quotations that must remain accessible, perform a one-time protected database migration to assign each record a new random public reference, then securely send the new link to the relevant customer.
- Do not create a public redirect from the old sequential reference to the new one; that would preserve the original enumeration weakness.
- Take a database backup and test the migration on a copy before changing production data.

No legacy production data was available in this session, so no data migration was attempted.

### 6. Email notifications

Email delivery is not wired to a provider in the current application. It requires a provider account and verified sender domain.

Recommended implementation after selecting a provider:
- Send a customer confirmation email after successful quotation submission.
- Send an admin notification containing the quotation reference and a secure admin link.
- Send an approved-proposal notification when an admin marks a quotation approved.
- Do not include customer phone/email or internal admin notes in public share links.
- Store provider API keys only in server-side environment secrets.
- Configure SPF, DKIM, and DMARC for the sender domain.
- Add delivery-failure logging and retry handling; do not fail the saved quotation if email delivery is temporarily unavailable.

### 7. Proper PDF generation

The current interface provides:
- A downloadable plain-text estimate summary.
- Browser Print / Save as PDF.
- A permanent HTML quotation page.

A branded, generated PDF attachment is not implemented. It requires selecting and installing a server-side PDF library or PDF service, designing a print template, and validating page breaks, fonts, INR formatting, and long service descriptions. Keep the existing browser print option until a real PDF has been implemented and tested.

### 8. Production smoke tests

After deployment, complete these checks manually:
- Customer can browse services and configure Basic, Standard, and Advanced tiers.
- Additional revision rounds change the cart total correctly.
- Add-on quantities update the total correctly.
- Applying a curated package shows the same total as the selected cart configuration.
- Backend/frontend dependency warnings prevent invalid submission on both client and server.
- Public quote links work for new random references and reject short legacy references.
- Public quote API responses contain no phone number, email address, internal admin note, or revision admin note.
- Admin login locks out after repeated invalid passcodes and successful login clears the failure counter.
- Admin routes reject unauthenticated requests.
- Admin cookie has HttpOnly, SameSite=Strict, and Secure attributes on HTTPS production.
- A catalogue price change does not rewrite an already submitted quotation snapshot.
- Database backup and restore works.
- Mobile cart, submission form, print view, keyboard navigation, and screen-reader labels are checked on real devices/browsers.

## Release gate

Do not treat the application as production-ready until:
1. CI is green.
2. Production secrets are configured and the old credentials are rotated.
3. Shared edge/Redis rate limiting is enabled if running multiple instances.
4. Database persistence and restore have been verified.
5. Legacy quote references have been reviewed with the owner.
6. Email/PDF decisions are either implemented or explicitly removed from the launch scope.
7. The production smoke-test checklist is complete.
