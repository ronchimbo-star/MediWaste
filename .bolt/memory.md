# Project memory

## Product intent & audience

- MediWaste: clinical waste collection service for UK small/low-volume aesthetics practitioners — mobile, home-based, and small clinics. PAYG model, no contracts/minimums.
- Sister site AestheticList.co.uk: directory of UK aesthetics practitioners/clinics, partnered with MediWaste. Trust-building for mobile practitioners.
- Target users: low-volume producers, sole and mobile practitioners needing flexible waste services. Service area: London, Kent, Essex, Surrey, Sussex, Hampshire.
- Client base also includes dental practices (e.g., 64 Dental Clinic) needing bespoke agreements.

## Brand personality & voice

- Professional, knowledgeable, reassuring. UK English. Emphasises compliance, safety, flexibility, understanding of small-practice constraints. No hard-sell tone; supportive partner for small businesses.

## Visual design & UX direction

- Vite + React SPA with lazy-loaded route pages (`src/App.tsx`), prerendered static routes, SEO/sitemap edge function.
- Pages: HomePage, news index with pagination (12 articles/page, Prev/Next, "Page X of Y"), service coverage, compliance, contact, quote, admin pages. Header has desktop + mobile nav; footer has service links and sitemap entries.
- News articles use HTML content with structured headings, FAQs, internal links, and external authority references (HSE, GOV.UK, NHS England, CQC).
- Home page has "GLP-1 Sharps Safe Return Network" section linking to `/glp1-sharps-safe-return`. Audit Builder/lead-magnet home sections and header "Waste Audit" links removed.
- Admin agreement edit page has a "Customise with AI" panel: paste area, extra-instructions field, generate button, side-by-side standard vs custom preview, fallback toggle, "Apply amendment" box.
- Custom agreement documents render as structured labelled lists — labels as clean subheadings (no bullet markers), only waste streams as bullets. User explicitly values clear list formatting.

## Decisions, constraints & rationale

- AI agreement customisation: agreements store an AI-generated custom document (JSONB) alongside the standard 6-section template; custom document replaces sections 1-6 on client-facing page when active; signing flow unchanged. Generation only after agreement saved as draft; pasted materials saved with agreement. Prompt tuned using 64 Dental Clinic amendments as reference; length constraints removed — output must fully reflect all pasted detail.
- Renderer-side de-duplication/formatting fixes (from 64 Dental draft feedback): waste streams as individual bullets with duplicates merged; fee table is single price source (fee sentences suppressed when in table); decimal-price sentence splitting fixed; label matching normalised; service labels render as subheadings, not bullets. Prompt-side rules forbid repeating info across block types.
- Audit tool routes (`/audit`, `/audit/:token`) kept live; only nav entries removed.
- GLP-1 page SEO, route, footer link, sitemap, prerender entry all wired.
- **Reliable email notifications (Dec 2026 fix):** quote-form email notifications were previously attempted browser-side with a single try and no record — silently lost on hiccup. Now a database trigger queues a detailed quote-request email the instant a submission lands; an every-minute cron job delivers via the durable email queue with retries and records provider results. Recipient is a Gmail address (see secure storage; do not record address contents here beyond role).
- Backfilled 27 missed notifications from the prior 14 days (labelled "missed notification"); all 42 queued emails sent successfully.
- Fixed two scheduled jobs (Gmail-to-app sync and weekday email briefing) that pointed at a stale old project URL and had been failing since ~24 Nov; four scheduled jobs now active. Gmail sync runs Sundays; email correspondence syncs into the app.
- Production build passes; queue drain verified.

## Open questions & assumptions

- Footer still links "Clinical Waste Audit" to old `/audit` page — keep or remove?
- Signing FAQ promises an email that is never sent — fix or remove the promise?
- GLP-1 pilot wording (6-12 months / 5-15 locations) assumed correct per user brief.
- AI builder output quality untested live; if still brief despite lifted limits, next tuning step is the model itself.
- PDF/Word export for custom agreements unresolved.
- User has not yet confirmed receipt of the 27 catch-up emails (esp. Wakeup Makeup) or the resumed Sunday Gmail sync.
- Not browser-tested: agreement AI builder output, PDF rendering, layout, pagination UI unverified by eye.