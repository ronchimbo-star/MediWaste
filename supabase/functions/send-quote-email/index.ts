import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface Product {
  type: string;
  quantity: string;
  size: string;
}

interface QuoteSubmission {
  id: string;
  business_name: string;
  contact_name: string;
  email: string;
  phone: string;
  postcode: string;
  service_type: string;
  products: Product[];
  frequency: string;
  additional_info?: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] || character);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const submission: QuoteSubmission = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const productsHtml = submission.products
      .map(
        (product) => `
        <tr>
          <td style="border: 1px solid #ddd; padding: 8px;">${escapeHtml(product.type)}</td>
          <td style="border: 1px solid #ddd; padding: 8px;">${escapeHtml(product.size)}</td>
          <td style="border: 1px solid #ddd; padding: 8px;">${escapeHtml(product.quantity)}</td>
        </tr>
      `,
      )
      .join("");

    const emailHtml = `
      <h2>New Quote Request</h2>

      <h3>Business Information</h3>
      <p><strong>Business Name:</strong> ${escapeHtml(submission.business_name)}</p>
      <p><strong>Contact Name:</strong> ${escapeHtml(submission.contact_name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(submission.email)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(submission.phone)}</p>
      <p><strong>Postcode:</strong> ${escapeHtml(submission.postcode)}</p>

      <h3>Service Details</h3>
      <p><strong>Service Type:</strong> ${escapeHtml(submission.service_type)}</p>
      <p><strong>Collection Frequency:</strong> ${escapeHtml(submission.frequency)}</p>

      <h3>Products Required</h3>
      <table style="border-collapse: collapse; width: 100%; margin: 20px 0;">
        <thead>
          <tr style="background-color: #f2f2f2;">
            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Waste Type</th>
            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Container Size</th>
            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Quantity</th>
          </tr>
        </thead>
        <tbody>
          ${productsHtml}
        </tbody>
      </table>

      ${submission.additional_info ? `
        <h3>Additional Information</h3>
        <p>${escapeHtml(submission.additional_info).replace(/\n/g, "<br>")}</p>
      ` : ""}

      <hr>
      <p style="color: #666; font-size: 12px;">Submitted via MediWaste Quote Form</p>
    `;

    const { data, error } = await supabase
      .from("email_queue")
      .insert({
        to_email: "ronchimbo@gmail.com",
        from_name: "Sarah Benson",
        from_email: "sarah.benson@mediwaste.co.uk",
        reply_to: submission.email && /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(submission.email.trim())
          ? submission.email.trim()
          : undefined,
        subject: `New Quote Request from ${submission.business_name}`,
        html: emailHtml,
        category: "quote_request",
        entity_type: "quote_requests",
        entity_id: submission.id,
      })
      .select("id")
      .maybeSingle();

    if (error) throw new Error(`Could not queue quote notification: ${error.message}`);

    return new Response(
      JSON.stringify({ success: true, queueId: data?.id ?? null }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    console.error("Quote notification error:", message);
    return new Response(
      JSON.stringify({ error: message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
});
