import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CustomSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: string[][];
}

interface CustomContent {
  title: string;
  intro: string;
  sections: CustomSection[];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode: "generate" | "amend" = body.mode === "amend" ? "amend" : "generate";
    const agreementId: string | undefined = body.agreementId;
    const sourceText: string = (body.sourceText || "").trim();
    const extraInstructions: string = (body.extraInstructions || "").trim();

    if (!agreementId) throw new Error("agreementId is required");
    if (mode === "generate" && !sourceText) {
      throw new Error("Paste the client emails, quotes and instructions to build the agreement");
    }
    if (mode === "amend" && !extraInstructions) {
      throw new Error("Amendment instructions are required");
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: agreement, error: fetchError } = await supabase
      .from("service_agreements")
      .select("*")
      .eq("id", agreementId)
      .maybeSingle();
    if (fetchError) throw new Error(`Failed to fetch agreement: ${fetchError.message}`);
    if (!agreement) throw new Error("Agreement not found");

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) throw new Error("OPENAI_API_KEY is not configured");

    const currentCustom = agreement.custom_content as CustomContent | null;
    const companyContext = `
Supplier (fixed): MediWaste LTD, ${agreement.override_company_address || "Unit 2 Capital Industrial Estate, Crabtree Manorway South, Belvedere, Kent, DA17 6BJ"}. Company No ${agreement.override_company_number || "15821509"}. Waste carrier licence ${agreement.override_carrier_licence || "CBDU542939"}.
Client: ${agreement.client_name}, ${agreement.client_address}. Contact: ${agreement.contact_name}, ${agreement.contact_email}, ${agreement.contact_phone}.
${agreement.collection_address ? `Collection address: ${agreement.collection_address}.` : "Collection address: same as the client address above."}
Agreement number: ${agreement.agreement_number}. Payment terms: ${agreement.payment_terms_days} days. Initial term: ${agreement.initial_term_months} months.
Fielded agreement data: waste types: ${(agreement.waste_types || []).join(", ") || "none"}. Waste items: ${JSON.stringify(agreement.waste_items || [])}. Collection frequency: ${agreement.collection_frequency}. Containers: ${agreement.containers}. Annual value field: ${agreement.annual_value || "not set"}.`;

    let prompt: string;

    if (mode === "amend" && currentCustom) {
      prompt = `You are drafting a bespoke UK clinical waste Service Agreement for MediWaste LTD.
An earlier AI-generated version of this agreement exists. Apply the new amendment instructions to it, keeping everything else as close to the earlier version as possible.

CURRENT CUSTOM AGREEMENT (JSON):
${JSON.stringify(currentCustom, null, 2)}

NEW AMENDMENT INSTRUCTIONS FROM MediWaste STAFF:
${extraInstructions}

AGREEMENT RECORD CONTEXT:
${companyContext}

Rewrite the full agreement applying the amendments. Return ONLY valid JSON in exactly this shape:
{
  "title": "Service Agreement",
  "intro": "1-3 sentence introduction naming the parties and the service",
  "sections": [
    { "heading": "e.g. 1. Services Provided", "bullets": ["..."], "paragraphs": ["..."], "table": [["Header A","Header B"],["row","row"]] }
  ]
}
Rules:
- There is NO word count, character limit or section limit. Cover everything the instructions and source materials require, in as much detail as they demand — never truncate, summarise or omit detail to keep the document short.
- Use paragraphs for explanatory clauses, bullets for separate obligations, services or exclusions, and tables for genuinely tabular information such as fees. Do not repeat the same fact in a paragraph, bullet and table.
- In Services Provided, use one bullet per waste stream, including its EWC code where available. Use separate labelled bullets for the collection address, container supply, documentation and excluded services rather than comma-separated lists.
- In any Fees & Charges section, put each price in one clear table only. Use short paragraphs for payment terms or collection rules, but do not repeat the table prices in prose or bullets.
- Include sections covering the services, collection model, fees (if provided), term and cancellation, obligations, liability and anything else the instructions require. Number the headings.
- Every instruction in the amendment notes must be reflected. Never contradict the amendment notes.
- UK English, plain wording suitable for a small business owner, no marketing fluff.`;
    } else {
      prompt = `You are drafting a bespoke UK clinical waste Service Agreement for MediWaste LTD.
Below are the pasted source materials: the client's emails, MediWaste quotes and any handwritten instructions from staff. Build the agreement from these materials and the agreement record.

PASTED SOURCE MATERIALS (verbatim, may include emails, quotes, notes):
${sourceText}
${extraInstructions ? `\nADDITIONAL INSTRUCTIONS FROM STAFF:\n${extraInstructions}` : ""}

AGREEMENT RECORD CONTEXT:
${companyContext}

Return ONLY valid JSON in exactly this shape:
{
  "title": "Service Agreement",
  "intro": "1-3 sentence introduction naming the parties and the service",
  "sections": [
    { "heading": "e.g. 1. Services Provided", "bullets": ["..."], "paragraphs": ["..."], "table": [["Header A","Header B"],["row","row"]] }
  ]
}
Rules:
- There is NO word count, character limit or section limit. Reflect every detail in the source materials — quotes, prices, schedules, exclusions and negotiated points — in full. Never truncate, summarise or omit content to keep the document short.
- Use paragraphs for explanatory clauses, bullets for separate obligations, services or exclusions, and tables for genuinely tabular information such as fees. Do not repeat the same fact in a paragraph, bullet and table.
- In Services Provided, use one bullet per waste stream, including its EWC code where available. Use separate labelled bullets for the collection address, container supply, documentation and excluded services rather than comma-separated lists.
- When the source materials give prices, set each price out exactly as quoted in one clear Fees & Charges table only. Use short paragraphs for payment terms or collection rules, but do not repeat the table prices in prose or bullets.
- Follow the client's negotiated position in the emails: if they rejected Flexi/prepaid terms, do not mention Flexi, prepaid collections, pro-rata refunds or admin fees.
- If the materials say an existing service is excluded or quoted separately, state that exclusion explicitly.
- Anything the materials do not cover, leave consistent with the agreement record context; do not invent prices or commitments.
- UK English, plain wording suitable for a small business owner, no marketing fluff.`;
    }

    const openaiResp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a UK commercial contracts drafter for MediWaste, a clinical waste company. Always respond with valid JSON only." },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        response_format: { type: "json_object" },
      }),
    });

    if (!openaiResp.ok) {
      const errText = await openaiResp.text();
      throw new Error(`OpenAI API error: ${openaiResp.status} - ${errText}`);
    }

    const openaiData = await openaiResp.json();
    const parsed = JSON.parse(openaiData.choices[0].message.content);

    const content: CustomContent = {
      title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Service Agreement",
      intro: typeof parsed.intro === "string" ? parsed.intro.trim() : "",
      sections: Array.isArray(parsed.sections)
        ? parsed.sections
            .filter((s: any) => s && typeof s.heading === "string")
            .map((s: any) => ({
              heading: s.heading,
              paragraphs: Array.isArray(s.paragraphs) ? s.paragraphs.filter((p: any) => typeof p === "string") : undefined,
              bullets: Array.isArray(s.bullets) ? s.bullets.filter((b: any) => typeof b === "string") : undefined,
              table: Array.isArray(s.table) ? s.table.filter((r: any) => Array.isArray(r)) : undefined,
            }))
        : [],
    };
    if (content.sections.length === 0) throw new Error("The AI returned an empty agreement — please try again");

    const updatePayload: Record<string, unknown> = {
      custom_content: content,
      use_custom_content: true,
      updated_at: new Date().toISOString(),
    };
    if (sourceText || extraInstructions) {
      updatePayload.custom_instructions = [sourceText, extraInstructions].filter(Boolean).join("\n\n---\n\n");
    }

    const { error: updateError } = await supabase
      .from("service_agreements")
      .update(updatePayload)
      .eq("id", agreementId);
    if (updateError) throw new Error(`Failed to save custom content: ${updateError.message}`);

    return new Response(JSON.stringify({ status: "ok", content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
