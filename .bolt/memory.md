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
- **Audit report PDF styling:** decorative backgrounds (risk pills, numbered circles) misaligned in generated PDFs and were removed in favour of plain bold colour-coded text — user's explicit preference. Risk ratings/severity labels: red = high, orange = medium, green = low. Recommendation numbers: bold red, no circle. Priority labels as bold coloured text (red/orange/blue). Subtle coloured card tints retained; logo renders fine. Prefer simple bold coloured text over background chips in PDF output generally.

## Decisions, constraints & rationale

- AI agreement customisation: agreements store an AI-generated custom document (JSONB) alongside the standard 6-section template; custom document replaces sections 1-6 on client-facing page when active; signing flow unchanged. Generation only after agreement saved as draft; pasted materials saved with agreement. Prompt tuned using 64 Dental Clinic amendments as reference; length constraints removed — output must fully reflect all pasted detail.
- Renderer-side de-duplication/formatting fixes (from 64 Dental draft feedback): waste streams as individual bullets with duplicates merged; fee table is single price source; decimal-price sentence splitting fixed; label matching normalised; service labels render as subheadings. Prompt-side rules forbid repeating info across block types.
- **Agreement "Under Review" unpublishing:** separate under-review flag independent of lifecycle status. When flagged, client link shows an "Agreement Under Review" screen (contact details from agreement overrides or site-wide defaults); accept/decline blocked at database rule level, not just UI. Admin list has eye toggle (hide/show) and amber "Under Review" marker. Motivation: force contact on unresponsive agreement links. Hiding takes effect immediately; UI change needs site publish.
- Audit tool routes (`/audit`, `/audit/:token`) kept live; only nav entries removed.
- GLP-1 page SEO, route, footer link, sitemap, prerender entry all wired.
- **Email notifications:** quote-form submissions queue a detailed email via a database trigger; an every-minute cron delivers through a durable email queue with retries; recipient is a Gmail address (see secure storage). 27 missed notifications backfilled; all 42 queued emails sent.
- Fixed two scheduled jobs pointing at a stale old project URL; four scheduled jobs now active. Gmail sync runs Sundays.
- Audit report PDF: replaced background-based badges with text-only styling; type check and production build pass.

## Open questions & assumptions

- Footer still links "Clinical Waste Audit" to old `/audit` page — keep or remove?
- Signing FAQ promises an email that is never sent — fix or remove the promise?
- GLP-1 pilot wording (6-12 months / 5-15 locations) assumed correct per user brief.
- AI builder output quality untested live; if still brief despite lifted limits, next tuning step is the model itself.
- PDF/Word export for custom agreements unresolved.
- User has not yet confirmed receipt of the 27 catch-up emails (esp. Wakeup Makeup) or the resumed Sunday Gmail sync.
- Not yet confirmed: user needs to republish and download a fresh audit report PDF to verify the new text-only styling (assistant couldn't visually inspect).