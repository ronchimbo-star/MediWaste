/*
# Add AI custom document content to service agreements

1. Purpose
   Lets MediWaste admin customise individual service agreements with an AI
   builder. Admin pastes client emails, quotes and instructions; an AI edge
   function (generate-agreement-content) generates a bespoke agreement
   document (e.g. including per-client pricing, removing Flexi/prepaid
   language, listing specific waste streams and exclusions).

2. Modified Tables
- `service_agreements`:
  - ADD `custom_content` jsonb nullable — the AI-generated custom agreement
    document. Shape: { title, intro, sections: [{ heading, paragraphs?,
    bullets?, table? }] } where table is an array of row arrays (first row
    is the header).
  - ADD `custom_instructions` text nullable — the pasted instructions,
    emails and quote excerpts the AI used, kept for reference and
    regeneration.
  - ADD `use_custom_content` boolean NOT NULL DEFAULT false — when true the
    public agreement page renders the custom document instead of the
    standard six-section template. Acceptance/decline flow is unchanged.

3. Security
- No new tables. service_agreements already has RLS (authenticated CRUD,
  public read by token) — no policy changes.
- Grants service_role SELECT and UPDATE on service_agreements so the
  generate-agreement-content edge function can read and update the row.
*/

ALTER TABLE service_agreements
  ADD COLUMN IF NOT EXISTS custom_content jsonb,
  ADD COLUMN IF NOT EXISTS custom_instructions text,
  ADD COLUMN IF NOT EXISTS use_custom_content boolean NOT NULL DEFAULT false;

GRANT SELECT, UPDATE ON service_agreements TO service_role;