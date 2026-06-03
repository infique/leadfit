import { NextResponse } from "next/server";

import { analyzeLeadWithOpenAI } from "@/lib/openai";
import { enrichLeadEmail, enrichLeadProfile } from "@/lib/email-enrichment";
import { findHubSpotDuplicates, syncQualifiedLeadToHubSpot } from "@/lib/hubspot";
import { HubSpotResult, normalizeLeadForDisplay, validateLeadForm } from "@/lib/lead-schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const confirmUpdate = Boolean(body.confirmUpdate);
    const syncHubSpot = Boolean(body.syncHubSpot);
    const validation = validateLeadForm(body);

    if (!validation.data) {
      return NextResponse.json(
        { message: "Please fix the highlighted fields.", errors: validation.errors },
        { status: 400 }
      );
    }

    const enrichment = await enrichLeadProfile(validation.data);
    const emailEnrichment = enrichment.lead.contactEmail
      ? undefined
      : await enrichLeadEmail(enrichment.lead);
    const lead = normalizeLeadForDisplay({
      ...enrichment.lead,
      contactEmail: enrichment.lead.contactEmail || emailEnrichment?.email || "",
      linkedInUrl: enrichment.lead.linkedInUrl || emailEnrichment?.linkedInUrl || "",
      contactCity: enrichment.lead.contactCity || emailEnrichment?.city || "",
      contactCountry: enrichment.lead.contactCountry || emailEnrichment?.country || ""
    });

    const analysis = await analyzeLeadWithOpenAI(lead);
    let hubspot: HubSpotResult = {
      steps: [
        {
          label: "HubSpot",
          status: "skipped",
          message: "Lead is not qualified, so no CRM records were created."
        }
      ]
    };

    const duplicateReview = analysis.qualified && canCreateHubSpotRecords(lead)
      ? await findHubSpotDuplicates(lead)
      : undefined;

    if (analysis.qualified && canCreateHubSpotRecords(lead)) {
      if (!syncHubSpot) {
        hubspot = {
          steps: [
            {
              label: "HubSpot",
              status: "skipped",
              message: duplicateReview
                ? "Existing HubSpot record found. Review the preview before updating."
                : "Review and edit the preview before creating HubSpot records."
            }
          ]
        };
      } else if (duplicateReview && !confirmUpdate) {
        hubspot = {
          steps: [
            {
              label: "HubSpot",
              status: "skipped",
              message: "Existing HubSpot record found. Confirm whether to update it."
            }
          ]
        };
      } else {
        hubspot = await syncQualifiedLeadToHubSpot(lead, analysis);
      }

      if ((duplicateReview && !confirmUpdate) || !syncHubSpot) {
        hubspot.steps.unshift({
          label: "Enrichment",
          status: enrichment.source ? "success" : "skipped",
          message: enrichment.source
            ? `Lead data enriched via ${enrichment.source}`
            : "No enrichment data was returned; analysis used the LinkedIn links and manual fields."
        });

        return NextResponse.json({ analysis, hubspot, lead, duplicateReview });
      }
    }

    hubspot.steps.unshift({
      label: "Enrichment",
      status: enrichment.source ? "success" : "skipped",
      message: enrichment.source
        ? `Lead data enriched via ${enrichment.source}`
        : "No enrichment data was returned; analysis used the LinkedIn links and manual fields."
    });

    if (analysis.qualified && !canCreateHubSpotRecords(lead)) {
      hubspot.steps.push({
        label: "HubSpot",
        status: "skipped",
        message:
          "Lead is qualified, but HubSpot creation needs a company website or company name, plus a lead LinkedIn URL or first name."
      });
    }

    return NextResponse.json({ analysis, hubspot, lead });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ message }, { status: 500 });
  }
}

function canCreateHubSpotRecords(lead: {
  companyName: string;
  websiteUrl: string;
  linkedInUrl: string;
  contactFirstName: string;
}) {
  return Boolean((lead.websiteUrl || lead.companyName) && (lead.linkedInUrl || lead.contactFirstName));
}
