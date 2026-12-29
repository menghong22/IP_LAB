# Week 13 Numbers — Campus Events

## Part A: Baseline Measurements (Before vs. After Fixes)

### Lighthouse — List Page (`/`)
*(Navigation, Desktop)*

| Metric | Before | After |
| :--- | :--- | :--- |
| Performance | 93 | 92 |
| Accessibility | 84 | 100 |
| Best Practices | 96 | 96 |
| SEO | 75 | 100 |
| FCP | 0.2 s | 0.2 s |
| LCP | 1.8 s | 1.8 s |
| TBT | 0 ms | 0 ms |
| CLS | 0.031 | 0 |
| Speed Index | 0.2 s | 0.2 s |

### Lighthouse — Event Detail Page (`/events/2`)
*(Navigation, Desktop)*

| Metric | Before | After |
| :--- | :--- | :--- |
| Performance | 100 | 100 |
| Accessibility | 95 | 95 |
| Best Practices | 96 | 96 |
| SEO | 82 | 100 |
| FCP | 0.2 s | 0.2 s |
| LCP | 0.5 s | 0.5 s |
| TBT | 0 ms | 0 ms |
| CLS | 0 | 0 |
| Speed Index | 0.2 s | 0.2 s |

### Lighthouse — My Bookings (`/my-bookings`)
*(Navigation, Desktop — Extra Baseline Run)*

| Metric | Before | After |
| :--- | :--- | :--- |
| Performance | 91 | 100 |
| Accessibility | 95 | 96 |
| Best Practices | 96 | 96 |
| SEO | 82 | 100 |
| FCP | 0.2 s | 0.2 s |
| LCP | 0.2 s | 0.5 s |
| TBT | 0 ms | 0 ms |
| CLS | 0 | 0 |
| Speed Index | 4.7 s | 0.2 s |

### Build & Network (Before)
- **Main JS bundle (`dist/assets/index-aNYgVi_X.js`):** 162.22 kB raw / 58.14 kB gzip
- **Stylesheet (`dist/assets/index-CE16MI2r.css`):** 5.05 kB raw / 1.43 kB gzip
- **`GET /events` (`events?sort=startsAt&order=...`):** 2.6 kB per request (5.2 kB / 3,947 B total across the 2 filtered requests in DevTools Network)
- **`Content-Encoding` header on `GET /events`:** None before P2

### Weak Connection Note
A student on a mobile phone with a weak connection can experience much slower performance than a desktop lab Lighthouse run due to slower mobile CPU execution, higher network latency and packet loss, cellular bandwidth throttling, and background OS/app contention.

---

## Part B: API Performance Fixes & Benchmarks

### Status
- **E2E tests:** `67 / 67` passing (`performance.e2e-spec.ts` green)

### P1 — Fix N+1 Query (`bookings.service.ts`)
- **Fix applied:** Replaced the `for` loop (`event.findUnique` per booking) in `findMine` with a single `prisma.booking.findMany` using `include: { event: { select: { id: true, title: true, startsAt: true } } }`.
- **`prisma:query` count for `GET /bookings` (4 bookings):** Before: `5` (1 + 4) | After: `1`

### P2 — Response Compression (`setup.ts`)
- **Fix applied:** Added `app.use(compression({ threshold: 1024 }))` in `configureApp`.
- **`GET /events?pageSize=10` download size:**
  - Without `Accept-Encoding: gzip`: `2743` bytes
  - With `Accept-Encoding: gzip`: `480` bytes (~82.5% reduction)

### P3 — HTTP Caching & ETags (`common/cache-control.ts`, controllers, `setup.ts`)
- **Fixes applied:**
  - `@Revalidate()` (`Cache-Control: no-cache`) on `GET /events` and `GET /events/:id`
  - `@NoStore()` (`Cache-Control: private, no-store`) on `GET /bookings`, `GET /bookings/:id`, and `GET /auth/me`
  - Static assets (`/uploads/`): `maxAge: '365d'`, `immutable: true`
- **ETag / `304 Not Modified` check (`localhost:3000/events/1`):**
  - `Cache-Control`: `no-cache`
  - `ETag`: `W/"12d-C7JHZrdZjZWxt8pe6BuXPdvuKNE"`
  - Conditional `If-None-Match` status: `HTTP/1.1 304 Not Modified`
  - Did the API still run the database query on `304`? Yes (Express computes the ETag from the serialized response body before sending `304` with no body).

### P4 — Database Indexes (`schema.prisma`)
- **Indexes added & migrated (`npx prisma migrate dev`):**
  - `Event_startsAt_idx` (`@@index([startsAt])`)
  - `Event_category_startsAt_idx` (`@@index([category, startsAt])`)
  - `Event_title_idx` (`@@index([title])`)
  - `Event_organiserId_idx` (`@@index([organiserId])`)
- **`EXPLAIN ANALYZE` results:**

| Query | Main Scan Node | Rows Removed by Filter | Execution Time |
| :--- | :--- | :--- | :--- |
| `WHERE category = 'sport'` | `Index Only Scan` (`Event_category_startsAt_idx`) | None | `1.023 ms` |
| `ORDER BY title ASC, id ASC LIMIT 10` | `Index Scan` (`Event_title_idx`) + `Incremental Sort` | None | `1.376 ms` |
| `WHERE "organiserId" = 2` | `Index Only Scan` (`Event_organiserId_idx`) | None | `0.578 ms` |
| `WHERE title ILIKE '%lab%' LIMIT 10` | `Seq Scan` | `50006` | `37.523 ms` |

- **Why the 4th query stays slow:** `title ILIKE '%lab%'` has a leading `%` wildcard and is case-insensitive, so PostgreSQL cannot use a standard B-tree index (`Event_title_idx`) and scans all 50,006 rows.

---

## Part C: Web Audit Findings & Fixes (W1–W8)

- **Test suite status:** `71 / 71` Vitest tests passing (including all `tests/a11y.test.ts` axe & keyboard checks, run with `NODE_OPTIONS="--localstorage-file=/tmp/vitest-localstorage" npm test`).

| ID | Issue Found | Tool(s) | Fix Applied |
| :--- | :--- | :--- | :--- |
| W1 | Card images lacked `alt` text, `loading="lazy"`, and explicit dimensions (`width`/`height` / `aspect-ratio`), risking CLS and wasted bandwidth. | `a11y.test.ts` (axe `image-alt`), Lighthouse | Added `:alt="event.title"`, `loading="lazy"`, `width="640"`, `height="360"`, and `aspect-ratio: 16 / 9` in `EventCard.vue` (and updated `EventDetailPage.vue` image attributes). |
| W2 | Event card headings used `<h4>` inside `<article>`, skipping heading levels from the page's `<h1>`. | `a11y.test.ts` (axe `heading-order`) | Changed the card title heading from `<h4>` to `<h2>` in `EventCard.vue`. |
| W3 | Notification toast `.close` button had no discernible text for screen readers. | `a11y.test.ts` (axe `button-name`) | Added `aria-label="Close"` to the `.close` button in `NotificationToasts.vue`. |
| W4 | `index.html` lacked `lang="en"` and `<meta name="description">`; `public/robots.txt` was missing. | `a11y.test.ts`, Lighthouse | Added `<html lang="en">` and `<meta name="description" ...>` in `web/index.html`, and created `web/public/robots.txt` (`User-agent: *` / `Allow: /`). |
| W5 | First Tab stop was not a skip link to `#main`, and `<main>` lacked `id="main"` / `tabindex="-1"`. | `a11y.test.ts` (keyboard check) | Added `<a href="#main" class="skip-link">Skip to main content</a>` and `<main id="main" tabindex="-1">` in `App.vue`. |
| W6 | Route changes did not update `document.title` or focus the destination page's `<h1>` (and detail pages did not show the event title). | `a11y.test.ts` (focus & title checks) | Added route title mapping and async `nextTick`/retry focus on `main h1` in `App.vue`, plus dynamic `${event.title} · Campus Events` in `EventDetailPage.vue`. |
| W7 | Invalid form fields lacked `aria-invalid`, `aria-describedby`, and focus on the first invalid input after submit. | `a11y.test.ts` (form validation check) | Added `aria-invalid`, `aria-describedby` linked to error `<p id="...">`, and `focusFirstInvalid()` in `LoginPage.vue`. |
| W8 | Secondary routes were eagerly imported in the main bundle instead of lazy-loaded. | `a11y.test.ts` (bundle split check) | Converted non-primary routes in `src/router/index.ts` to dynamic `() => import(...)` while keeping `EventsPage` eager. |
