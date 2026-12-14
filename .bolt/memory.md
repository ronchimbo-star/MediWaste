# Project memory

## Product intent & audience

- MediWaste: clinical waste collection service for UK small/low-volume aesthetics practitioners — mobile, home-based, and small clinics. PAYG model, no contracts/minimums.
- Sister site AestheticList.co.uk: directory of UK aesthetics practitioners/clinics, partnered with MediWaste. Trust-building for mobile practitioners.
- Target users: low-volume producers (e.g., 2-3 Botox clients/month), sole practitioners, mobile practitioners needing flexible waste services.
- Service area: London, Kent, Essex, Surrey, Sussex, Hampshire.
- Client base also includes dental practices (e.g., 64 Dental Clinic) needing bespoke agreements.

## Brand personality & voice

- Professional, knowledgeable, reassuring. UK English. Emphasises compliance, safety, flexibility, and understanding of small-practice constraints.
- No hard-sell tone; positions MediWaste as supportive partner for small businesses.

## Visual design & UX direction

- Vite + React SPA with lazy-loaded route pages (`src/App.tsx`), prerendered static routes, and SEO/sitemap edge function.
- Pages: HomePage, news index with pagination (12 articles/page, Prev/Next, "Page X of Y"), service coverage, compliance, contact, quote, admin pages.
- Header has desktop + mobile nav; footer has service links and sitemap entries.
- News articles use HTML content with structured headings (h2/h3), FAQs, internal links, and external authority references (HSE, GOV.UK, NHS England, CQC).
- Home page has "GLP-1 Sharps Safe Return Network" section above testimonials, linking to `/glp1-sharps-safe-return`. Audit Builder/lead-magnet home sections and header "Waste Audit" links removed.
- Admin agreement edit page has a "Customise with AI" panel (between Company Details and Internal Notes): paste area, optional extra-instructions field, generate button, side-by-side preview of standard vs custom document, fallback toggle, and an "Apply amendment" box.
- Custom agreement documents render as structured, clearly labelled lists — labels as clean subheadings (no bullet markers), only individual waste streams as bullets. User explicitly values clear list formatting.

## Decisions, constraints & rationale

- AI agreement customisation module: agreements store an AI-generated custom document (JSONB) alongside the standard 6-section template. AI edge function reads the saved agreement + pasted materials; prompt tuned using the 64 Dental Clinic amendments as reference test case.
- Custom document replaces sections 1-6 on the client-facing agreement page when active; parties block, accept/decline buttons, and signing flow unchanged.
- Generation only allowed after the agreement is saved as draft. Pasted source materials saved with the agreement.
- Length constraints removed from AI builder (user request): no word/character/section limit — output must fully reflect all pasted detail, never truncate or summarise for brevity.
- Renderer-side de-duplication and formatting fixes (driven by 64 Dental draft feedback):
  - Waste streams as individual bullets; duplicate stream entries (e.g., Gypsum) merged; repeated labelled items removed.
  - Fee table is the single source for prices; fee sentences suppressed when shown in the table.
  - Sentence splitting fixed so decimal prices no longer break fee text into fragments.
  - Label matching normalised so variants like "Waste Streams Covered" / "Waste Streams Covered include" map to the same heading; service labels (Waste Streams Covered, Excluded Services, Container Supply, Collection Address) render as subheadings, not bullets.
- Prompt-side instructions also forbid repeating information across block types; existing custom agreements display more cleanly without regeneration.
- Audit tool routes (`/audit`, `/audit/:token`) kept live; only nav entries removed — route preservation for existing users/tokens.
- GLP-1 page SEO, route, footer link, sitemap, and prerender `STATIC_ROUTES` entry all wired up.
- Production build passes after all changes.
- Not browser-tested; agreement AI builder output, PDF rendering, layout, and pagination UI unverified by eye.

## Open questions & assumptions

- Footer still links "Clinical Waste Audit" to old `/audit` page — keep or remove?
- Signing FAQ promises an email that is never sent — fix or remove the promise?
- GLP-1 pilot wording (6-12 months / 5-15 locations) assumed correct per user brief.
- AI builder output quality untested live; prompt may need tuning after first real use. If output is still unusually brief despite lifted limits, next tuning step is the model itself.
- Whether custom agreement documents need PDF/Word export is unresolved.
- Latest PDF/renderer fixes not yet visually confirmed by user; awaiting feedback after republish.