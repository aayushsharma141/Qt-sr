# Smart Service Quotation Builder

A modular **Service Commerce Engine** & customer-facing web application for website development, digital services, and business automation—designed for the Indian market (`₹ INR` formatting).

Instead of forcing clients into opaque fixed packages or technical forms, customers browse 10 structured development phases, compare **Basic**, **Standard**, and **Advanced** configurations side-by-side, customize optional enhancements, see a live quotation breakdown, and submit a structured quotation request.

## Key Capabilities

### 1. Customer Storefront (`/`)
- **Light Editorial Showroom + Dark Persistent Quotation Summary**: Warm `#F8F8F6` storefront paired with a high-contrast `#141416` live quotation panel (desktop sticky sidebar + mobile bottom bar & full-screen review sheet).
- **10 Modular Service Phases across 5 Logical Categories**:
  1. Discovery & Planning
  2. Content Strategy
  3. UI/UX Design
  4. Frontend Development
  5. Backend Development & CMS
  6. Integrations & Add-ons
  7. SEO & Search Readiness
  8. Testing, QA & Deployment
  9. Business Workflow Automation
  10. Post-Launch Maintenance & Support (Monthly Retainer)
- **Curated Starting Blueprints**: Optional one-click starter configurations (*Essential Business Website*, *Growth Company Website*, *Dynamic Platform + Automation*) that populate editable individual phases rather than locking the buyer.
- **3-Tier Configurator Drawer**: Compare Basic, Standard, and Advanced tiers, cumulative deliverables, delivery durations, included revision limits, separately selectable additional revision rounds (₹750 per round), quantity-enabled add-ons, and *Requires assessment* notices without losing state.
- **Dependency & Exclusion Enforcement**: Real-time detection of required prerequisites (e.g., Backend requires Frontend) with one-click resolution, enforced on both client and server.
- **Persistent State**: Selections and customer draft inputs survive page refreshes via `localStorage`.
- **Short Submission Flow & Permanent Reference Link (`/quote/[reference]`)**: Generates an unguessable public reference (`QT-YYYYMM-` + 24 hexadecimal characters), stores an immutable price snapshot, offers a downloadable/printable summary, and captures optional 1-question clarity feedback.

### 2. Passcode-Protected Studio Admin Workspace (`/admin`)
- **Passcode Authentication**: Protected via HMAC-signed HTTP-only session cookies, timing-safe passcode comparison, process-local login throttling, and production-only secret validation. The `studio2026` fallback is development-only; production requires explicit secrets.
- **Quotation Review & Lifecycle Management**: Inspect submitted enquiries, update statuses (`submitted`, `under_review`, `approved`, `rejected`, `expired`), attach confirmed proposal totals, timelines, payment milestones, and scope exclusions, and record an immutable revision trail.
- **Catalogue & Master Rate Card Editor**: Edit service names, descriptions, Basic/Standard/Advanced INR prices, deliverables, and add-ons, or add new service phases—without mutating previously submitted quotation snapshots.
- **Strict Commercial / Internal Costing Boundary**: Store private internal estimated hours and vendor/margin notes per service in the database without ever exposing them in public API responses.
- **Brand, Contingency & GST Settings**: Edit studio identity, toggle the *Illustrative Rate Card* banner, configure contingency buffer %, and enable/disable GST %.
- **Analytics & Feedback Loop**: View catalogue views, service selection vs. removal counts, tier popularity, average quotation value, and customer clarity feedback.

## Getting Started

```bash
npm install
npm run dev
```

For production configuration, security limitations, persistent database requirements, email/PDF integration tasks, legacy quotation handling, and the release checklist, see [`docs/PRODUCTION-READINESS-HANDOFF.md`](docs/PRODUCTION-READINESS-HANDOFF.md).

Run automated pricing, dependency, public-reference privacy, revision add-on, and snapshot immutability tests:

```bash
npm test
```
