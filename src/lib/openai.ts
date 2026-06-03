import { IcpAnalysis, LeadFormData, normalizeScore } from "@/lib/lead-schema";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";

export async function analyzeLeadWithOpenAI(lead: LeadFormData): Promise<IcpAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const response = await fetch(OPENAI_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.1,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "lead_icp_analysis",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              score: { type: "number", minimum: 0, maximum: 100 },
              qualified: { type: "boolean" },
              industry: { type: "string" },
              geography: { type: "string" },
              companySize: { type: "string" },
              companyCountry: { type: "string" },
              decisionMakerMatch: { type: "boolean" },
              contactCity: { type: "string" },
              contactCountry: { type: "string" },
              reasoning: {
                type: "array",
                items: { type: "string" },
                minItems: 1
              }
            },
            required: [
              "score",
              "qualified",
              "industry",
              "geography",
              "companySize",
              "companyCountry",
              "decisionMakerMatch",
              "contactCity",
              "contactCountry",
              "reasoning"
            ]
          }
        }
      },
      messages: [
        {
          role: "system",
          content:
            "You are an AI lead qualification assistant for SDRs. Evaluate ICP fit using the provided company name, website URL, company LinkedIn URL, contact LinkedIn URL, job title, and notes. If data is missing, analyze the available LinkedIn URLs and manual fields, make a conservative estimate, and mention uncertainty in reasoning. Treat Europe as the whole European region, including EU and non-EU European countries. Malta is in Europe and is a target geography. Qualified must be true only when score is 80 or higher."
        },
        {
          role: "user",
          content: buildPrompt(lead)
        }
      ]
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${detail}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("OpenAI did not return an analysis.");
  }

  const parsed = JSON.parse(content) as IcpAnalysis;
  const score = normalizeScore(parsed.score);

  return {
    score,
    qualified: score >= 80,
    industry: parsed.industry || "Unknown",
    geography: parsed.geography || "Unknown",
    companySize: parsed.companySize || "Unknown",
    companyCountry: parsed.companyCountry || "",
    decisionMakerMatch: Boolean(parsed.decisionMakerMatch),
    contactCity: parsed.contactCity || "",
    contactCountry: parsed.contactCountry || "",
    reasoning: Array.isArray(parsed.reasoning) && parsed.reasoning.length
      ? parsed.reasoning
      : ["Not enough information to provide detailed reasoning."]
  };
}

function buildPrompt(lead: LeadFormData): string {
  return `
Evaluate this lead against the ICP.

ICP industry categories: Fintech, Blockchain, Banking, Healthcare, E-commerce, SaaS, Travel, E-learning.
Important industry rule: Do not require exact string matches. Treat LinkedIn-style industries semantically and map them into the closest ICP category.
Examples that should count as ICP-fit:
- Software Development, Technology, Information and Internet, IT Services and IT Consulting, Internet, Computer Software, Information Technology & Services -> SaaS / technology-fit
- Financial Services, Banking, Capital Markets, Investment Management, Payments, Insurance, Accounting -> Fintech / Banking-fit when the business model is relevant
- Hospitals and Health Care, Medical Practices, Wellness and Fitness Services, Biotechnology, Medical Equipment Manufacturing -> Healthcare-fit
- Retail, Online and Mail Order Retail, Consumer Goods, Marketplace, Apparel and Fashion -> E-commerce-fit when the company sells or enables online commerce
- Travel Arrangements, Hospitality, Airlines and Aviation, Leisure, Travel & Tourism -> Travel-fit
- E-Learning Providers, Education, Professional Training and Coaching, Higher Education -> E-learning-fit
- Blockchain Services, Cryptocurrency, Web3, Digital Assets -> Blockchain-fit
If a LinkedIn industry is adjacent to one of these categories, do not penalize the lead for wording differences. Penalize only when the company is clearly outside these semantic categories.
Target geography: Europe, United Kingdom, USA, Australia, Israel, Canada.
Important geography rule: Europe means the whole European region. Malta is in Europe and must be treated as target geography. Do not lower the score because a company is located in Malta.
Company size: 1-200 employees.
Decision makers: CEO, CTO, COO, CPO, VP Engineering, VP Product, Founder, Director, Managing Director, Head of Engineering, Head of Product.

Qualification rules:
- score >= 80 means qualified
- score < 80 means not qualified

Lead:
- Company Name: ${lead.companyName || "Not provided"}
- Website URL: ${lead.websiteUrl || "Not provided"}
- Company LinkedIn URL: ${lead.companyLinkedInUrl || "Not provided"}
- Company Industry: ${lead.companyIndustry || "Not provided"}
- Company City: ${lead.companyCity || "Not provided"}
- Company Country/Region: ${lead.companyCountry || "Not provided"}
- Contact First Name: ${lead.contactFirstName || "Not provided"}
- Contact Last Name: ${lead.contactLastName || "Not provided"}
- Contact Email: ${lead.contactEmail || "Not provided"}
- Job Title: ${lead.jobTitle || "Not provided"}
- Contact LinkedIn URL: ${lead.linkedInUrl || "Not provided"}
- Contact City: ${lead.contactCity || "Not provided"}
- Contact Country/Region: ${lead.contactCountry || "Not provided"}
- Notes: ${lead.notes || "Not provided"}

If the company's country can be inferred from the provided data or notes, return it in companyCountry.
If the lead's city or country can be inferred from the provided data or notes, return it in contactCity and contactCountry. For example, if the lead is in Berlin, contactCity must be "Berlin".
`;
}
