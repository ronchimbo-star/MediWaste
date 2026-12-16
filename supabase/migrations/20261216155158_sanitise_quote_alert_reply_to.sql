/*
# Sanitise reply-to addresses so a malformed enquirer email cannot block notifications

1. Problem
- The 16 Dec quote request (Milosz Olszewski / IM Dental Care) was correctly queued for
  the admin, but every send attempt failed with a provider validation error: the
  enquirer typed their email as `info@imdental.co.u` (typo), and using it verbatim as
  the reply-to address made the provider reject the whole email (422, all 4 attempts).
- Result: no notification email, despite the queue, logs and retries all working.

2. Fix
- `queue_quote_request_alert()` (trigger on `quote_requests`) now validates the
  enquirer's email address against a simple `something@domain.tld` pattern before
  using it as reply-to. Invalid or missing addresses fall back to the admin's own
  address (reply goes to the admin, exactly like other alerts). The enquirer's address
  as typed is still shown in the email body so the admin can see and correct typos.

3. Modified functions
- `public.queue_quote_request_alert()`: added v_valid_email check using a regexp.
  No schema changes, no RLS changes.

4. Companion changes outside this migration
- The email processor and quote-email edge functions are updated to sanitise reply-to
  as well (defence in depth for any queue row, whatever created it).
- The two failed queue rows for the 16 Dec request are requeued with a safe reply-to.

5. Security
- Function remains SECURITY DEFINER, search_path pinned, revoked from PUBLIC/anon/
  authenticated. Unchanged.
*/

CREATE OR REPLACE FUNCTION public.queue_quote_request_alert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business text;
  v_contact text;
  v_email text;
  v_phone text;
  v_postcode text;
  v_service text;
  v_frequency text;
  v_extra text;
  v_products jsonb;
  v_safe_business text;
  v_rows text;
  v_html text;
  v_reply_to text;
BEGIN
  v_business := coalesce(NEW.business_name, NEW.company_name, '(not provided)');
  v_contact := coalesce(NEW.contact_name, '(not provided)');
  v_email := coalesce(NEW.email, '(not provided)');
  v_phone := coalesce(NEW.phone, '(not provided)');
  v_postcode := coalesce(NEW.postcode, '(not provided)');
  v_service := coalesce(NEW.service_type, NEW.business_type, '(not provided)');
  v_frequency := coalesce(NEW.frequency, '(not provided)');
  v_extra := coalesce(NEW.additional_info, NEW.message, '');
  v_products := coalesce(NEW.products, NEW.items, '[]'::jsonb);

  -- Only use the enquirer's address as reply-to when it is well-formed;
  -- a malformed address must never block the notification.
  IF v_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[a-zA-Z]{2,}$' THEN
    v_reply_to := v_email;
  ELSE
    v_reply_to := 'sarah.benson@mediwaste.co.uk';
  END IF;

  -- HTML-escape user-provided text
  v_safe_business := replace(replace(replace(v_business, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');

  -- Build the products table rows (each product: type / size / quantity)
  SELECT string_agg(
    format(
      '<tr><td style="border:1px solid #ddd;padding:8px;">%s</td><td style="border:1px solid #ddd;padding:8px;">%s</td><td style="border:1px solid #ddd;padding:8px;">%s</td></tr>',
      replace(replace(replace(coalesce(p->>'type', '-'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
      replace(replace(replace(coalesce(p->>'size', '-'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
      replace(replace(replace(coalesce(p->>'quantity', '-'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
    ),
    ''
  )
  INTO v_rows
  FROM jsonb_array_elements(v_products) AS p;

  IF v_rows IS NULL OR v_rows = '' THEN
    v_rows := '<tr><td colspan="3" style="border:1px solid #ddd;padding:8px;">No containers specified</td></tr>';
  END IF;

  v_html := format(
$html$
<h2 style="margin:0 0 4px;color:#0056b3;">New Quote Request</h2>
<p style="margin:0 0 16px;color:#666;">Received %s (UK time)</p>

<h3 style="color:#0056b3;">Business Information</h3>
<p><strong>Business:</strong> %s<br>
<strong>Contact:</strong> %s<br>
<strong>Email:</strong> %s<br>
<strong>Phone:</strong> %s<br>
<strong>Postcode:</strong> %s</p>

<h3 style="color:#0056b3;">Service Details</h3>
<p><strong>Service type:</strong> %s<br>
<strong>Collection frequency:</strong> %s</p>

<h3 style="color:#0056b3;">Containers Required</h3>
<table style="border-collapse:collapse;width:100%%;max-width:600px;">
<thead><tr style="background:#f2f2f2;">
<th style="border:1px solid #ddd;padding:8px;text-align:left;">Waste Type</th>
<th style="border:1px solid #ddd;padding:8px;text-align:left;">Container Size</th>
<th style="border:1px solid #ddd;padding:8px;text-align:left;">Quantity</th>
</tr></thead>
<tbody>%s</tbody>
</table>
%s
<p style="color:#999;font-size:12px;margin-top:24px;">Submitted via the MediWaste quote form.</p>
$html$,
    to_char(now() AT TIME ZONE 'Europe/London', 'DD Mon YYYY HH24:MI'),
    v_safe_business,
    replace(replace(replace(v_contact, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    replace(replace(replace(v_email, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    replace(replace(replace(v_phone, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    replace(replace(replace(v_postcode, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    replace(replace(replace(v_service, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    replace(replace(replace(v_frequency, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'),
    v_rows,
    CASE WHEN v_extra <> '' THEN
      format(
        '<h3 style="color:#0056b3;">Additional Information</h3><p>%s</p>',
        replace(replace(replace(v_extra, '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
      )
    ELSE ''
    END
  );

  INSERT INTO email_queue (to_email, from_name, from_email, reply_to, subject, html, category, entity_type, entity_id)
  VALUES (
    'ronchimbo@gmail.com',
    'MediWaste Quote Alerts',
    'sarah.benson@mediwaste.co.uk',
    v_reply_to,
    format('New quote request: %s', v_safe_business),
    v_html,
    'quote_request',
    'quote_requests',
    NEW.id::text
  );

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.queue_quote_request_alert() FROM PUBLIC, anon, authenticated;

-- Requeue the failed 16 Dec notifications with a safe reply-to address
UPDATE email_queue
SET status = 'queued',
    attempts = 0,
    next_attempt_at = now(),
    last_error = NULL,
    reply_to = 'sarah.benson@mediwaste.co.uk',
    updated_at = now()
WHERE status = 'failed'
  AND category = 'quote_request'
  AND reply_to = 'info@imdental.co.u';
