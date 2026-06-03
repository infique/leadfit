import { LeadFormData } from "@/lib/lead-schema";

export type EmailEnrichment = {
  email?: string;
  linkedInUrl?: string;
  city?: string;
  country?: string;
  source?: string;
};

type ProspeoPersonResponse = {
  person?: {
    first_name?: string;
    last_name?: string;
    full_name?: string;
    email?: { email?: string; status?: string };
    linkedin_url?: string;
    current_job_title?: string;
    location?: { city?: string; country?: string };
  };
  company?: ProspeoCompany;
};

type ProspeoCompany = {
  name?: string;
  website?: string;
  domain?: string;
  industry?: string;
  employee_range?: string;
  linkedin_url?: string;
  location?: { city?: string; country?: string };
};

export type LeadProfileEnrichment = {
  lead: LeadFormData;
  source?: string;
};

export async function enrichLeadProfile(lead: LeadFormData): Promise<LeadProfileEnrichment> {
  const pdlResult = await enrichLeadProfileWithPdl(lead);

  if (pdlResult.source) {
    return pdlResult;
  }

  const apiKey = process.env.PROSPEO_API_KEY;

  if (!apiKey) {
    return { lead };
  }

  const [personResult, companyResult] = await Promise.all([
    enrichPersonWithProspeo(apiKey, lead),
    enrichCompanyWithProspeo(apiKey, lead)
  ]);

  const person = personResult.person;
  const company = companyResult.company ?? personResult.company;
  const names = splitName(person?.full_name);

  return {
    source: person || company ? "Prospeo" : undefined,
    lead: {
      ...lead,
      companyName: lead.companyName || company?.name || "",
      websiteUrl: lead.websiteUrl || normalizeWebsite(company?.website || company?.domain),
      companyLinkedInUrl: lead.companyLinkedInUrl || company?.linkedin_url || "",
      companyIndustry: lead.companyIndustry || company?.industry || "",
      companyCity: lead.companyCity || company?.location?.city || "",
      contactFirstName: lead.contactFirstName || person?.first_name || names.firstName || "",
      contactLastName: lead.contactLastName || person?.last_name || names.lastName || "",
      contactEmail: lead.contactEmail || person?.email?.email || "",
      jobTitle: lead.jobTitle || person?.current_job_title || "",
      linkedInUrl: lead.linkedInUrl || person?.linkedin_url || "",
      contactCity: lead.contactCity || person?.location?.city || "",
      contactCountry: lead.contactCountry || person?.location?.country || ""
    }
  };
}

export async function enrichLeadEmail(lead: LeadFormData): Promise<EmailEnrichment> {
  if (lead.contactEmail) {
    return { email: lead.contactEmail, source: "Manual" };
  }

  const enrichers = [findWithPdl, findWithProspeo, findWithHunter, findWithSnov];

  for (const enrich of enrichers) {
    try {
      const result = await enrich(lead);
      if (result.email) {
        return result;
      }
    } catch {
      continue;
    }
  }

  return {};
}

async function enrichLeadProfileWithPdl(lead: LeadFormData): Promise<LeadProfileEnrichment> {
  const apiKey = process.env.PDL_API_KEY;

  if (!apiKey) {
    return { lead };
  }

  const [person, company] = await Promise.all([
    enrichPersonWithPdl(apiKey, lead),
    enrichCompanyWithPdl(apiKey, lead)
  ]);

  if (!person && !company) {
    return { lead };
  }

  return {
    source: "People Data Labs",
    lead: {
      ...lead,
      companyName: lead.companyName || company?.name || readString(person, "job_company_name"),
      websiteUrl:
        lead.websiteUrl ||
        normalizeWebsite(company?.website || readString(person, "job_company_website")),
      companyLinkedInUrl:
        lead.companyLinkedInUrl ||
        company?.linkedinUrl ||
        normalizeLinkedIn(readString(person, "job_company_linkedin_url")),
      companyIndustry:
        lead.companyIndustry ||
        company?.industry ||
        readString(person, "job_company_industry") ||
        readString(person, "industry"),
      companyCity:
        lead.companyCity ||
        company?.city ||
        readString(person, "job_company_location_locality"),
      companyCountry:
        lead.companyCountry ||
        company?.country ||
        readString(person, "job_company_location_country"),
      contactFirstName: lead.contactFirstName || readString(person, "first_name"),
      contactLastName: lead.contactLastName || readString(person, "last_name"),
      contactEmail: lead.contactEmail || readEmail(person),
      jobTitle: lead.jobTitle || readString(person, "job_title"),
      linkedInUrl:
        lead.linkedInUrl ||
        normalizeLinkedIn(readString(person, "linkedin_url")) ||
        normalizeLinkedIn(readString(person, "profile")),
      contactCity: lead.contactCity || readString(person, "location_locality"),
      contactCountry: lead.contactCountry || readString(person, "location_country")
    }
  };
}

async function findWithPdl(lead: LeadFormData): Promise<EmailEnrichment> {
  const apiKey = process.env.PDL_API_KEY;

  if (!apiKey) {
    return {};
  }

  const person = await enrichPersonWithPdl(apiKey, lead);

  return {
    email: readEmail(person),
    linkedInUrl:
      normalizeLinkedIn(readString(person, "linkedin_url")) ||
      normalizeLinkedIn(readString(person, "profile")),
    city: readString(person, "location_locality"),
    country: readString(person, "location_country"),
    source: "People Data Labs"
  };
}

async function enrichPersonWithPdl(
  apiKey: string,
  lead: LeadFormData
): Promise<Record<string, unknown> | null> {
  if (!lead.linkedInUrl && !lead.contactEmail && !lead.contactFirstName) {
    return null;
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    min_likelihood: "5"
  });

  if (lead.linkedInUrl) {
    params.append("profile", normalizeLinkedInForPdl(lead.linkedInUrl));
  }

  if (lead.contactEmail) {
    params.append("email", lead.contactEmail);
  }

  if (lead.contactFirstName || lead.contactLastName) {
    params.append("first_name", lead.contactFirstName);
    params.append("last_name", lead.contactLastName);
  }

  if (lead.companyName) {
    params.append("company", lead.companyName);
  }

  if (lead.websiteUrl) {
    params.append("company_domain", domainFromUrl(lead.websiteUrl));
  }

  const response = await fetch(
    `https://api.peopledatalabs.com/v5/person/enrich?${params.toString()}`
  );

  if (!response.ok) {
    return null;
  }

  const payload = await response.json() as { status?: number; data?: Record<string, unknown> };
  return payload.status === 200 ? payload.data ?? null : null;
}

async function enrichCompanyWithPdl(
  apiKey: string,
  lead: LeadFormData
): Promise<{
  name?: string;
  website?: string;
  linkedinUrl?: string;
  industry?: string;
  city?: string;
  country?: string;
} | null> {
  if (!lead.companyLinkedInUrl && !lead.websiteUrl && !lead.companyName) {
    return null;
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    min_likelihood: "5"
  });

  if (lead.companyLinkedInUrl) {
    params.append("profile", normalizeLinkedInForPdl(lead.companyLinkedInUrl));
  }

  if (lead.websiteUrl) {
    params.append("website", domainFromUrl(lead.websiteUrl));
  }

  if (lead.companyName) {
    params.append("name", lead.companyName);
  }

  const response = await fetch(
    `https://api.peopledatalabs.com/v5/company/enrich?${params.toString()}`
  );

  if (!response.ok) {
    return null;
  }

  const payload = await response.json() as {
    status?: number;
    data?: {
      name?: string;
      website?: string;
      profiles?: string[];
      linkedin_url?: string;
      industry?: string;
      location?: { locality?: string; country?: string; name?: string };
    };
  };

  if (payload.status !== 200 || !payload.data) {
    return null;
  }

  return {
    name: payload.data.name,
    website: payload.data.website,
    linkedinUrl:
      normalizeLinkedIn(payload.data.linkedin_url) ||
      payload.data.profiles?.find((profile) => profile.includes("linkedin.com/company")),
    industry: payload.data.industry,
    city: payload.data.location?.locality || payload.data.location?.name,
    country: payload.data.location?.country
  };
}

async function findWithProspeo(lead: LeadFormData): Promise<EmailEnrichment> {
  const apiKey = process.env.PROSPEO_API_KEY;

  if (!apiKey) {
    return {};
  }

  const payload = await enrichPersonWithProspeo(apiKey, lead);

  return {
    email: payload.person?.email?.email,
    linkedInUrl: payload.person?.linkedin_url,
    city: payload.person?.location?.city,
    country: payload.person?.location?.country,
    source: "Prospeo"
  };
}

async function enrichPersonWithProspeo(
  apiKey: string,
  lead: LeadFormData
): Promise<ProspeoPersonResponse> {
  const response = await fetch("https://api.prospeo.io/enrich-person", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-KEY": apiKey
    },
    body: JSON.stringify({
      only_verified_email: true,
      data: {
        first_name: lead.contactFirstName,
        last_name: lead.contactLastName,
        linkedin_url: lead.linkedInUrl || undefined,
        company_name: lead.companyName,
        company_website: domainFromUrl(lead.websiteUrl),
        company_linkedin_url: lead.companyLinkedInUrl || undefined
      }
    })
  });

  if (!response.ok) {
    return {};
  }

  return response.json() as Promise<ProspeoPersonResponse>;
}

async function enrichCompanyWithProspeo(
  apiKey: string,
  lead: LeadFormData
): Promise<{ company?: ProspeoCompany }> {
  if (!lead.companyLinkedInUrl && !lead.websiteUrl && !lead.companyName) {
    return {};
  }

  const response = await fetch("https://api.prospeo.io/enrich-company", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-KEY": apiKey
    },
    body: JSON.stringify({
      data: {
        company_linkedin_url: lead.companyLinkedInUrl || undefined,
        company_website: lead.websiteUrl ? domainFromUrl(lead.websiteUrl) : undefined,
        company_name: lead.companyName || undefined
      }
    })
  });

  if (!response.ok) {
    return {};
  }

  return response.json() as Promise<{ company?: ProspeoCompany }>;
}

async function findWithHunter(lead: LeadFormData): Promise<EmailEnrichment> {
  const apiKey = process.env.HUNTER_API_KEY;

  if (!apiKey) {
    return {};
  }

  const params = new URLSearchParams({
    domain: domainFromUrl(lead.websiteUrl),
    first_name: lead.contactFirstName,
    api_key: apiKey
  });

  if (lead.contactLastName) {
    params.set("last_name", lead.contactLastName);
  } else {
    params.set("full_name", lead.contactFirstName);
  }

  const response = await fetch(`https://api.hunter.io/v2/email-finder?${params.toString()}`);

  if (!response.ok) {
    return {};
  }

  const payload = await response.json() as {
    data?: {
      email?: string;
      linkedin_url?: string | null;
    };
  };

  return {
    email: payload.data?.email,
    linkedInUrl: payload.data?.linkedin_url ?? undefined,
    source: "Hunter"
  };
}

async function findWithSnov(lead: LeadFormData): Promise<EmailEnrichment> {
  const clientId = process.env.SNOV_CLIENT_ID;
  const clientSecret = process.env.SNOV_CLIENT_SECRET;

  if (!clientId || !clientSecret || !lead.contactLastName) {
    return {};
  }

  const tokenResponse = await fetch("https://api.snov.io/v1/oauth/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret
    })
  });

  if (!tokenResponse.ok) {
    return {};
  }

  const tokenPayload = await tokenResponse.json() as { access_token?: string };
  const accessToken = tokenPayload.access_token;

  if (!accessToken) {
    return {};
  }

  const startResponse = await fetch("https://api.snov.io/v2/emails-by-domain-by-name/start", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      rows: [
        {
          first_name: lead.contactFirstName,
          last_name: lead.contactLastName,
          domain: domainFromUrl(lead.websiteUrl)
        }
      ]
    })
  });

  if (!startResponse.ok) {
    return {};
  }

  const startPayload = await startResponse.json() as { data?: { task_hash?: string } };
  const taskHash = startPayload.data?.task_hash;

  if (!taskHash) {
    return {};
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }

    const resultParams = new URLSearchParams({ task_hash: taskHash });
    const resultResponse = await fetch(
      `https://api.snov.io/v2/emails-by-domain-by-name/result?${resultParams.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    if (!resultResponse.ok) {
      return {};
    }

    const resultPayload = await resultResponse.json() as {
      status?: string;
      data?: Array<{ result?: Array<{ email?: string; smtp_status?: string }> }>;
    };

    if (resultPayload.status !== "completed") {
      continue;
    }

    const email = resultPayload.data
      ?.flatMap((row) => row.result ?? [])
      .find((item) => item.email && item.smtp_status !== "invalid")?.email;

    return email ? { email, source: "Snov.io" } : {};
  }

  return {};
}

function domainFromUrl(value: string): string {
  if (!value) {
    return "";
  }

  const url = new URL(value);
  return url.hostname.replace(/^www\./, "");
}

function normalizeWebsite(value?: string): string {
  if (!value) {
    return "";
  }

  return value.startsWith("http://") || value.startsWith("https://")
    ? value
    : `https://${value}`;
}

function normalizeLinkedIn(value?: string): string {
  if (!value) {
    return "";
  }

  return value.startsWith("http://") || value.startsWith("https://")
    ? value
    : `https://${value}`;
}

function normalizeLinkedInForPdl(value: string): string {
  return value.replace(/^https?:\/\//, "").replace(/^www\./, "");
}

function readString(source: Record<string, unknown> | null | undefined, key: string): string {
  const value = source?.[key];
  return typeof value === "string" ? value : "";
}

function readEmail(source: Record<string, unknown> | null | undefined): string {
  const directEmail =
    readString(source, "work_email") ||
    readString(source, "email") ||
    readString(source, "recommended_personal_email");

  if (directEmail) {
    return directEmail;
  }

  for (const key of ["work_emails", "emails", "personal_emails"]) {
    const value = source?.[key];

    if (!Array.isArray(value)) {
      continue;
    }

    const email = value.find((item) => typeof item === "string" && item.includes("@"));

    if (typeof email === "string") {
      return email;
    }
  }

  return "";
}

function splitName(value?: string): { firstName: string; lastName: string } {
  if (!value) {
    return { firstName: "", lastName: "" };
  }

  const [firstName = "", ...rest] = value.trim().split(/\s+/);
  return { firstName, lastName: rest.join(" ") };
}
