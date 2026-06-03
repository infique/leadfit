import { enrichLeadEmail } from "@/lib/email-enrichment";
import {
  DuplicateReview,
  HubSpotResult,
  HubSpotStep,
  IcpAnalysis,
  LeadFormData
} from "@/lib/lead-schema";

const HUBSPOT_BASE_URL = "https://api.hubapi.com";
const TASK_SUBJECT = "connect + enroll seq + assign owner";

type HubSpotObject = {
  id: string;
  properties?: Record<string, string | null>;
};

type HubSpotApiError = Error & {
  status?: number;
  detail?: string;
};

export async function findHubSpotDuplicates(lead: LeadFormData): Promise<DuplicateReview | undefined> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;

  if (!token) {
    throw new Error("HUBSPOT_ACCESS_TOKEN is not configured.");
  }

  const enrichment = await enrichLeadEmail(lead);
  const companyDomain = domainFromUrl(lead.websiteUrl);
  const companyLinkedInUrl = normalizeUrl(lead.companyLinkedInUrl);
  const contactEmail = enrichment.email || lead.contactEmail;
  const contactLinkedInUrl = normalizeUrl(lead.linkedInUrl || enrichment.linkedInUrl);

  const [company, contact] = await Promise.all([
    findExistingCompany(token, companyDomain, companyLinkedInUrl),
    findExistingContact(token, contactEmail, contactLinkedInUrl)
  ]);

  if (!company && !contact) {
    return undefined;
  }

  return {
    company: company
      ? {
          id: company.id,
          message: "A company with this domain or LinkedIn URL already exists in HubSpot."
        }
      : undefined,
    contact: contact
      ? {
          id: contact.id,
          message: "A contact with this email or LinkedIn URL already exists in HubSpot."
        }
      : undefined
  };
}

export async function syncQualifiedLeadToHubSpot(
  lead: LeadFormData,
  analysis: IcpAnalysis
): Promise<HubSpotResult> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;

  if (!token) {
    throw new Error("HUBSPOT_ACCESS_TOKEN is not configured.");
  }

  const steps: HubSpotStep[] = [];
  const enrichment = await enrichLeadEmail(lead);
  steps.push({
    label: "Email",
    status: enrichment.email ? "success" : "skipped",
    message: enrichment.email
      ? `Email found via ${enrichment.source ?? "enrichment"}`
      : "No email found or enrichment API keys are not configured.",
    id: enrichment.email
  });

  const companyDomain = domainFromUrl(lead.websiteUrl);
  const companyLinkedInUrl = normalizeUrl(lead.companyLinkedInUrl);
  const existingCompany = await findExistingCompany(
    token,
    companyDomain,
    companyLinkedInUrl
  );

  const companyProperties = {
    name: toTitleCase(lead.companyName) || lead.companyLinkedInUrl,
    domain: companyDomain,
    website: lead.websiteUrl,
    industry: toHubSpotIndustry(lead.companyIndustry || analysis.industry),
    linkedin_company_page: companyLinkedInUrl,
    city: toTitleCase(lead.companyCity),
    country: toTitleCase(lead.companyCountry || analysis.companyCountry || "")
  };

  const company = existingCompany
    ? await updateObject(token, "companies", existingCompany.id, companyProperties)
    : await createObject(token, "companies", companyProperties);

  steps.push({
    label: "Company",
    status: "success",
    message: existingCompany ? "Company already exists and was updated" : "Company created",
    id: company.id
  });

  const contactEmail = enrichment.email || lead.contactEmail;
  const contactLinkedInUrl = normalizeUrl(lead.linkedInUrl || enrichment.linkedInUrl);
  const existingContact = await findExistingContact(token, contactEmail, contactLinkedInUrl);

  const contactProperties = {
    firstname: toTitleCase(lead.contactFirstName),
    lastname: toTitleCase(lead.contactLastName),
    email: contactEmail,
    jobtitle: toTitleCase(lead.jobTitle),
    linkedin: contactLinkedInUrl,
    linkedinbio: contactLinkedInUrl,
    city: toTitleCase(lead.contactCity || enrichment.city || analysis.contactCity || ""),
    country: toTitleCase(lead.contactCountry || enrichment.country || analysis.contactCountry || "")
  };

  const contact = existingContact
    ? await updateObject(token, "contacts", existingContact.id, contactProperties)
    : await createObject(token, "contacts", contactProperties);

  steps.push({
    label: "Contact",
    status: "success",
    message: existingContact ? "Contact already exists and was updated" : "Contact created",
    id: contact.id
  });

  await associateContactWithCompany(token, contact.id, company.id);
  steps.push({
    label: "Association",
    status: "success",
    message: "Contact associated with company"
  });

  const task = await tryCreateTask(token, contact.id);
  steps.push(task.step);

  return {
    companyId: company.id,
    contactId: contact.id,
    taskId: task.id,
    steps
  };
}

async function findExistingCompany(
  token: string,
  domain: string,
  linkedInUrl: string
): Promise<HubSpotObject | null> {
  const filters = [
    domain ? { propertyName: "domain", operator: "EQ", value: domain } : null,
    linkedInUrl ? { propertyName: "linkedin_company_page", operator: "EQ", value: linkedInUrl } : null
  ].filter((filter): filter is { propertyName: string; operator: string; value: string } =>
    Boolean(filter?.value)
  );

  return searchObjectAny(token, "companies", filters);
}

async function findExistingContact(
  token: string,
  email: string,
  linkedInUrl: string
): Promise<HubSpotObject | null> {
  const filters = [
    email ? { propertyName: "email", operator: "EQ", value: email } : null,
    linkedInUrl ? { propertyName: "linkedin", operator: "EQ", value: linkedInUrl } : null
  ].filter((filter): filter is { propertyName: string; operator: string; value: string } =>
    Boolean(filter?.value)
  );

  const existingByEmailOrLinkedIn = await searchObjectAny(token, "contacts", filters);

  if (existingByEmailOrLinkedIn) {
    return existingByEmailOrLinkedIn;
  }

  return null;
}

async function searchObjectAny(
  token: string,
  objectType: "companies" | "contacts",
  filters: Array<{ propertyName: string; operator: string; value: string }>
): Promise<HubSpotObject | null> {
  if (!filters.length) {
    return null;
  }

  const response = await hubspotFetch(token, `/crm/v3/objects/${objectType}/search`, {
    method: "POST",
    body: JSON.stringify({
      filterGroups: filters.map((filter) => ({ filters: [filter] })),
      limit: 1
    })
  });

  const payload = (await response.json()) as { results?: HubSpotObject[] };
  return payload.results?.[0] ?? null;
}

async function searchObject(
  token: string,
  objectType: "companies" | "contacts",
  filters: Array<{ propertyName: string; operator: string; value: string }>
): Promise<HubSpotObject | null> {
  const response = await hubspotFetch(token, `/crm/v3/objects/${objectType}/search`, {
    method: "POST",
    body: JSON.stringify({
      filterGroups: [{ filters }],
      limit: 1
    })
  });

  const payload = (await response.json()) as { results?: HubSpotObject[] };
  return payload.results?.[0] ?? null;
}

async function createObject(
  token: string,
  objectType: "companies" | "contacts",
  properties: Record<string, string | undefined>
): Promise<HubSpotObject> {
  const cleanProperties = Object.fromEntries(
    Object.entries(properties).filter(([, value]) => value)
  );

  const response = await hubspotFetch(token, `/crm/v3/objects/${objectType}`, {
    method: "POST",
    body: JSON.stringify({ properties: cleanProperties })
  });

  return response.json() as Promise<HubSpotObject>;
}

async function updateObject(
  token: string,
  objectType: "companies" | "contacts",
  objectId: string,
  properties: Record<string, string | undefined>
): Promise<HubSpotObject> {
  const cleanProperties = Object.fromEntries(
    Object.entries(properties).filter(([, value]) => value)
  );

  const response = await hubspotFetch(token, `/crm/v3/objects/${objectType}/${objectId}`, {
    method: "PATCH",
    body: JSON.stringify({ properties: cleanProperties })
  });

  return response.json() as Promise<HubSpotObject>;
}

async function associateContactWithCompany(
  token: string,
  contactId: string,
  companyId: string
): Promise<void> {
  await hubspotFetch(
    token,
    `/crm/v4/objects/contact/${contactId}/associations/company/${companyId}`,
    {
      method: "PUT",
      body: JSON.stringify([
        {
          associationCategory: "HUBSPOT_DEFINED",
          associationTypeId: 1
        }
      ])
    }
  );
}

async function createTask(
  token: string,
  contactId: string
): Promise<HubSpotObject> {
  const dueDate = new Date().toISOString();
  const response = await hubspotFetch(token, "/crm/v3/objects/tasks", {
    method: "POST",
    body: JSON.stringify({
      properties: {
        hs_timestamp: dueDate,
        hs_task_subject: TASK_SUBJECT,
        hs_task_status: "NOT_STARTED",
        hs_task_priority: "HIGH",
        hs_task_type: "TODO"
      },
      associations: [
        {
          to: { id: contactId },
          types: [
            {
              associationCategory: "HUBSPOT_DEFINED",
              associationTypeId: 204
            }
          ]
        }
      ]
    })
  });

  return response.json() as Promise<HubSpotObject>;
}

async function tryCreateTask(
  token: string,
  contactId: string
): Promise<{ id?: string; step: HubSpotStep }> {
  try {
    const task = await createTask(token, contactId);

    return {
      id: task.id,
      step: {
        label: "Task",
        status: "success",
        message: `Task created: ${TASK_SUBJECT}`,
        id: task.id
      }
    };
  } catch (error) {
    if (isMissingScopeError(error)) {
      return {
        step: {
          label: "Task",
          status: "skipped",
          message:
            "Task was not created. Add the HubSpot automation scope to the private app token."
        }
      };
    }

    throw error;
  }
}

async function hubspotFetch(
  token: string,
  path: string,
  init: RequestInit
): Promise<Response> {
  const response = await fetch(`${HUBSPOT_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init.headers
    }
  });

  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`HubSpot request failed: ${response.status} ${detail}`) as HubSpotApiError;
    error.status = response.status;
    error.detail = detail;
    throw error;
  }

  return response;
}

function domainFromUrl(value: string): string {
  if (!value) {
    return "";
  }

  const url = new URL(value);
  return url.hostname.replace(/^www\./, "");
}

function normalizeUrl(value: string | undefined): string {
  return (value ?? "").trim().replace(/\/+$/, "");
}

function isMissingScopeError(error: unknown): boolean {
  const hubspotError = error as HubSpotApiError;
  return hubspotError.status === 403 && Boolean(hubspotError.detail?.includes("MISSING_SCOPES"));
}

function toHubSpotIndustry(value: string): string | undefined {
  const normalized = value.trim().toLowerCase().replace(/&/g, "and");

  if (!normalized) {
    return undefined;
  }

  const exact: Record<string, string> = {
    "accounting": "ACCOUNTING",
    "airlines/aviation": "AIRLINES_AVIATION",
    "banking": "BANKING",
    "biotechnology": "BIOTECHNOLOGY",
    "capital markets": "CAPITAL_MARKETS",
    "computer and network security": "COMPUTER_NETWORK_SECURITY",
    "computer games": "COMPUTER_GAMES",
    "computer hardware": "COMPUTER_HARDWARE",
    "computer networking": "COMPUTER_NETWORKING",
    "computer software": "COMPUTER_SOFTWARE",
    "consumer goods": "CONSUMER_GOODS",
    "e-learning": "E_LEARNING",
    "education management": "EDUCATION_MANAGEMENT",
    "financial services": "FINANCIAL_SERVICES",
    "health, wellness and fitness": "HEALTH_WELLNESS_AND_FITNESS",
    "higher education": "HIGHER_EDUCATION",
    "hospital and health care": "HOSPITAL_HEALTH_CARE",
    "hospitality": "HOSPITALITY",
    "information services": "INFORMATION_SERVICES",
    "information technology and services": "INFORMATION_TECHNOLOGY_AND_SERVICES",
    "insurance": "INSURANCE",
    "internet": "INTERNET",
    "investment banking": "INVESTMENT_BANKING",
    "investment management": "INVESTMENT_MANAGEMENT",
    "leisure, travel and tourism": "LEISURE_TRAVEL_TOURISM",
    "medical devices": "MEDICAL_DEVICES",
    "medical practice": "MEDICAL_PRACTICE",
    "online media": "ONLINE_MEDIA",
    "pharmaceuticals": "PHARMACEUTICALS",
    "professional training and coaching": "PROFESSIONAL_TRAINING_COACHING",
    "retail": "RETAIL",
    "venture capital and private equity": "VENTURE_CAPITAL_PRIVATE_EQUITY"
  };

  if (exact[normalized]) {
    return exact[normalized];
  }

  if (includesAny(normalized, ["software", "saas", "computer software"])) {
    return "COMPUTER_SOFTWARE";
  }

  if (includesAny(normalized, ["technology", "information technology", "it services", "internet"])) {
    return "INFORMATION_TECHNOLOGY_AND_SERVICES";
  }

  if (includesAny(normalized, ["fintech", "financial", "payments", "finance"])) {
    return "FINANCIAL_SERVICES";
  }

  if (includesAny(normalized, ["banking", "bank"])) {
    return "BANKING";
  }

  if (includesAny(normalized, ["healthcare", "health care", "hospital", "medical"])) {
    return "HOSPITAL_HEALTH_CARE";
  }

  if (includesAny(normalized, ["ecommerce", "e-commerce", "commerce", "retail"])) {
    return "RETAIL";
  }

  if (includesAny(normalized, ["travel", "tourism", "leisure"])) {
    return "LEISURE_TRAVEL_TOURISM";
  }

  if (includesAny(normalized, ["learning", "education", "edtech"])) {
    return "E_LEARNING";
  }

  return undefined;
}

function includesAny(value: string, tokens: string[]): boolean {
  return tokens.some((token) => value.includes(token));
}

function toTitleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) {
        return "";
      }

      if (word === word.toUpperCase() && word.length <= 4) {
        return word;
      }

      return word
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join("-");
    })
    .join(" ");
}
