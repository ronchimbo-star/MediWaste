/*
# Quote-request admin alerts via email queue + cron URL fixes

1. Purpose
- New quote requests (the public quote form) previously notified the admin only via a
  browser-side call to the `send-quote-email` edge function. If that call failed
  (network, cold start, ad-blocker, Resend error) the email was silently lost with no
  record. The Annida Boiling / Wakeup Makeup request of 11 Dec 2026 is a confirmed miss.
- This migration makes the notification database-driven, exactly like the existing
  customer/certificate/collection-request alerts: an AFTER INSERT trigger on
  `quote_requests` queues a detailed email into `email_queue`, and the existing
  every-minute `process-email-queue` cron delivers it with retries (up to 4 attempts)
  and logs every attempt to `email_send_log`.

2. New functions
- `queue_quote_request_alert()`: trigger function (SECURITY DEFINER). Builds a branded
  HTML email with the full submission (business, contact, service type, products table,
  frequency, additional info), sets reply-to to the submitter, and inserts one
  `email_queue` row (category `quote_request`, entity_type `quote_requests`,
  entity_id = quote request id). HTML-escapes all user-provided text.

3. Modified tables
- `quote_requests`: new AFTER INSERT trigger `alert_admin_new_quote_request`.
  No columns added or removed.

4. Scheduled jobs fixed
- `weekly-gmail-sync` cron pointed at a stale project URL
  (`uukdqgqpvzdxwmslqfmm.supabase.co`). Rescheduled to the current project
  (`xezovslgxkhzjumtfrjn.supabase.co`) so the Sunday 2am Gmail sync actually runs.
- `daily-email-briefing` cron had the same stale URL. Rescheduled to the current
  project so weekday briefings resume.

5. Security
- No RLS changes: `email_queue` already allows service_role writes only; the trigger
  runs as the table owner. `queue_quote_request_alert` is revoked from PUBLIC, anon
  and authenticated — it is only callable as a trigger.

6. Important notes
- The email content is richer than the old `queue_admin_alert` generic alert (full
  products table and submission details), and reply-to is the submitter so the admin
  can answer directly.
- The frontend's separate fire-and-forget email call is being removed in the same
  change; this trigger is now the single, reliable notification path.
*/

-- 1. Trigger function queueing the detailed quote-request email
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
<p style="color:#999;font-size:12px;margin-top:24px;">Submitted via the MediWaste quote form. Reply to this email to respond directly to the enquirer.</p>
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
    v_email,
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

DROP TRIGGER IF EXISTS alert_admin_new_quote_request ON quote_requests;
CREATE TRIGGER alert_admin_new_quote_request
  AFTER INSERT ON quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.queue_quote_request_alert();

-- 2. Reschedule the weekly Gmail sync to the current project URL
DO $$
BEGIN
  BEGIN
    PERFORM cron.unschedule('weekly-gmail-sync');
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  PERFORM cron.schedule(
    'weekly-gmail-sync',
    '0 2 * * 0',
    $CRON$
      SELECT net.http_post(
        url := 'https://xezovslgxkhzjumtfrjn.supabase.co/functions/v1/sync-gmail',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || current_setting('app.supabase_anon_key', true)
        ),
        body := jsonb_build_object('maxResults', 150)
      );
    $CRON$
  );
END $$;

-- 3. Reschedule the weekday email briefing to the current project URL
DO $$
BEGIN
  BEGIN
    PERFORM cron.unschedule('daily-email-briefing');
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  PERFORM cron.schedule(
    'daily-email-briefing',
    '30 12 * * 1-5',
    $CRON$
      SELECT net.http_post(
        url := 'https://xezovslgxkhzjumtfrjn.supabase.co/functions/v1/daily-email-briefing',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || current_setting('app.supabase_anon_key', true)
        ),
        body := jsonb_build_object('sendEmail', true)
      );
    $CRON$
  );
END $$;
