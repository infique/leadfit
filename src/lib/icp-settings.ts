export const icpSettingsStorageKey = "leadfit-icp-settings";

export type IcpSettings = {
  industries: string[];
  geographies: string[];
  companySizes: string[];
  decisionMakers: string[];
  keywords: string[];
  negativeKeywords: string[];
  searchLimit: number;
  productContext: {
    companyName: string;
    websiteUrl: string;
    description: string;
    idealCustomers: string;
    exclusions: string;
  };
};

export const defaultIcpSettings: IcpSettings = {
  industries: [
    "Fintech",
    "Blockchain",
    "Banking",
    "Healthcare",
    "E-commerce",
    "SaaS",
    "Travel",
    "E-learning",
    "Software Development",
    "Technology, Information and Internet",
    "IT Services and IT Consulting"
  ],
  geographies: ["Europe", "United Kingdom", "USA", "Australia", "Israel", "Canada"],
  companySizes: ["1-10", "11-50", "51-200"],
  decisionMakers: [
    "CEO",
    "CTO",
    "COO",
    "CPO",
    "VP Engineering",
    "VP Product",
    "Founder",
    "Director",
    "Managing Director",
    "Head of Engineering",
    "Head of Product"
  ],
  keywords: ["software", "platform", "digital product", "SaaS", "web app", "mobile app"],
  negativeKeywords: ["enterprise 1000+", "government only", "agency reseller"],
  searchLimit: 25,
  productContext: {
    companyName: "Code & Care",
    websiteUrl: "",
    description:
      "Software development partner helping companies build web apps, mobile apps, AI products, and dedicated engineering teams.",
    idealCustomers:
      "Growing startups and SMBs that need product development, engineering capacity, AI features, or CRM/workflow automation.",
    exclusions:
      "Companies outside the target geography, companies with no clear digital product need, or contacts without decision-making influence."
  }
};

export function normalizeIcpSettings(input: unknown): IcpSettings {
  const value = input as Partial<IcpSettings> | undefined;
  const productContext = value?.productContext as Partial<IcpSettings["productContext"]> | undefined;

  return {
    industries: readList(value?.industries, defaultIcpSettings.industries),
    geographies: readList(value?.geographies, defaultIcpSettings.geographies),
    companySizes: readList(value?.companySizes, defaultIcpSettings.companySizes),
    decisionMakers: readList(value?.decisionMakers, defaultIcpSettings.decisionMakers),
    keywords: readList(value?.keywords, defaultIcpSettings.keywords),
    negativeKeywords: readList(value?.negativeKeywords, defaultIcpSettings.negativeKeywords),
    searchLimit: readSearchLimit(value?.searchLimit),
    productContext: {
      companyName: readString(productContext?.companyName, defaultIcpSettings.productContext.companyName),
      websiteUrl: readString(productContext?.websiteUrl, defaultIcpSettings.productContext.websiteUrl),
      description: readString(productContext?.description, defaultIcpSettings.productContext.description),
      idealCustomers: readString(productContext?.idealCustomers, defaultIcpSettings.productContext.idealCustomers),
      exclusions: readString(productContext?.exclusions, defaultIcpSettings.productContext.exclusions)
    }
  };
}

function readList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);

  return normalized.length ? normalized : fallback;
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function readSearchLimit(value: unknown): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return defaultIcpSettings.searchLimit;
  }

  return Math.max(1, Math.min(100, Math.round(value)));
}
