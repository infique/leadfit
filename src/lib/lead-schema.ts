export type LeadFormData = {
  companyName: string;
  websiteUrl: string;
  companyLinkedInUrl: string;
  companyIndustry: string;
  companyCity: string;
  companyCountry: string;
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
  jobTitle: string;
  linkedInUrl: string;
  contactCity: string;
  contactCountry: string;
  notes: string;
};

export type IcpAnalysis = {
  score: number;
  qualified: boolean;
  industry: string;
  geography: string;
  companySize: string;
  companyCountry: string;
  decisionMakerMatch: boolean;
  contactCity: string;
  contactCountry: string;
  reasoning: string[];
};

export type HubSpotStep = {
  label: string;
  status: "success" | "skipped" | "error";
  message: string;
  id?: string;
};

export type HubSpotResult = {
  companyId?: string;
  contactId?: string;
  taskId?: string;
  steps: HubSpotStep[];
};

export type DuplicateReview = {
  company?: {
    id: string;
    message: string;
  };
  contact?: {
    id: string;
    message: string;
  };
};

export type AnalyzeResponse = {
  analysis: IcpAnalysis;
  hubspot: HubSpotResult;
  lead?: LeadFormData;
  duplicateReview?: DuplicateReview;
};

export function validateLeadForm(input: unknown): {
  data?: LeadFormData;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const value = input as Partial<Record<keyof LeadFormData, unknown>>;

  const data: LeadFormData = {
    companyName: readString(value.companyName),
    websiteUrl: readString(value.websiteUrl),
    companyLinkedInUrl: readString(value.companyLinkedInUrl),
    companyIndustry: readString(value.companyIndustry),
    companyCity: readString(value.companyCity),
    companyCountry: readString(value.companyCountry),
    contactFirstName: readString(value.contactFirstName),
    contactLastName: readString(value.contactLastName),
    contactEmail: readString(value.contactEmail),
    jobTitle: readString(value.jobTitle),
    linkedInUrl: readString(value.linkedInUrl),
    contactCity: readString(value.contactCity),
    contactCountry: readString(value.contactCountry),
    notes: readString(value.notes)
  };

  if (data.websiteUrl && !isValidUrl(data.websiteUrl)) {
    errors.websiteUrl = "Enter a valid website URL.";
  }

  if (data.linkedInUrl && !isValidUrl(data.linkedInUrl)) {
    errors.linkedInUrl = "Enter a valid LinkedIn URL.";
  }

  if (data.companyLinkedInUrl && !isValidUrl(data.companyLinkedInUrl)) {
    errors.companyLinkedInUrl = "Enter a valid company LinkedIn URL.";
  }

  if (data.contactEmail && !isValidEmail(data.contactEmail)) {
    errors.contactEmail = "Enter a valid email address.";
  }

  if (!data.companyLinkedInUrl && !data.websiteUrl) {
    errors.companyLinkedInUrl = "Company LinkedIn URL or website is required.";
  }

  if (!data.linkedInUrl && !data.contactFirstName) {
    errors.linkedInUrl = "Contact LinkedIn URL or first name is required.";
  }

  return {
    data: Object.keys(errors).length ? undefined : data,
    errors
  };
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function normalizeScore(score: unknown): number {
  if (typeof score !== "number" || Number.isNaN(score)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function normalizeLeadForDisplay(lead: LeadFormData): LeadFormData {
  return {
    ...lead,
    companyName: toTitleCase(lead.companyName),
    companyCity: toTitleCase(lead.companyCity),
    companyCountry: toTitleCase(lead.companyCountry),
    contactFirstName: toTitleCase(lead.contactFirstName),
    contactLastName: toTitleCase(lead.contactLastName),
    jobTitle: toTitleCase(lead.jobTitle),
    contactCity: toTitleCase(lead.contactCity),
    contactCountry: toTitleCase(lead.contactCountry)
  };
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
