/*
# Add "under review" visibility flag to service agreements

1. Purpose
- Lets admin temporarily take a service agreement off public view (its secure client
  link shows an "Under Review — please contact your account manager" message instead
  of the document). Use case: an agreement has been sent but the client has not
  acknowledged, accepted or paid; admin wants to withdraw access pending a discussion.
- Uses a dedicated boolean flag rather than changing `status`, so the agreement's
  lifecycle state (draft / sent / accepted / declined) is preserved and admin can
  restore visibility with one click.

2. Modified tables
- `service_agreements`: new column `under_review` (boolean, NOT NULL, default false).
  Existing rows default to false = visible, no behaviour change until admin opts in.

3. Security
- RLS tightened: the anon UPDATE policy `anon_can_accept_or_decline_sent_agreement`
  now also requires `under_review = false` on the row being updated (USING), so a
  review-hidden agreement cannot be accepted or declined via the public link.
  Admin update policy is unchanged (admins can still edit everything).
- No grants changed: authenticated already has full admin-gated access and anon has
  the column-restricted UPDATE it had before.

4. Important notes
- The flag is reversible: toggling it off restores normal client access instantly.
- Admin UI toggle to be added in the same change (Service Agreements list page).
*/

ALTER TABLE service_agreements ADD COLUMN IF NOT EXISTS under_review boolean NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "anon_can_accept_or_decline_sent_agreement" ON service_agreements;
CREATE POLICY "anon_can_accept_or_decline_sent_agreement" ON service_agreements
  FOR UPDATE TO anon
  USING (status = 'sent' AND under_review = false)
  WITH CHECK (status IN ('accepted', 'declined'));
