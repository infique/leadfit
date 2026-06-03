# LeadFit

A complete MVP web app for SDRs and lead generators. It analyzes a lead against an ICP with OpenAI, displays a structured qualification result, and creates or reuses HubSpot CRM company/contact records for qualified leads.

## Stack

- Next.js 15
- TypeScript
- TailwindCSS
- Node.js API Routes
- OpenAI API
- HubSpot CRM API

## Features

- Lead form with validation and loading states
- Short input flow using company and lead LinkedIn URLs
- OpenAI ICP scoring with structured JSON output
- Qualified threshold: score >= 80
- HubSpot duplicate prevention for companies and contacts
- Optional email discovery via Prospeo, Hunter, or Snov.io
- Company creation or reuse
- Contact creation or reuse
- Company and contact owner assignment
- Contact-to-company association
- Follow-up task creation
- HubSpot status and object ID display

## Setup

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env.local
```

Add your OpenAI key:

```bash
OPENAI_API_KEY=your_openai_api_key
```

Optionally choose a model:

```bash
OPENAI_MODEL=gpt-4o-mini
```

Create a HubSpot Private App token and add it:

```bash
HUBSPOT_ACCESS_TOKEN=your_hubspot_private_app_token
```

The HubSpot private app needs CRM permissions for reading/writing companies, contacts, tasks, owners, and associations.

Optional email enrichment providers:

```bash
PDL_API_KEY=your_people_data_labs_api_key
PROSPEO_API_KEY=your_prospeo_api_key
HUNTER_API_KEY=your_hunter_api_key
SNOV_CLIENT_ID=your_snov_client_id
SNOV_CLIENT_SECRET=your_snov_client_secret
```

If the contact email field is empty, the app tries People Data Labs first, Prospeo second, Hunter third, and Snov.io fourth. If no provider keys are configured or no email is found, the contact is still created without an email when the remaining HubSpot data is available.

Run the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Qualification Logic

The AI evaluates:

- Company LinkedIn URL
- Lead LinkedIn URL
- Company name
- Website URL
- Job title
- Notes

ICP:

- Industries: Fintech, Blockchain, Banking, Healthcare, E-commerce, SaaS, Travel, E-learning
- Geography: Europe, United Kingdom, USA, Australia, Israel, Canada
- Company size: 1-200 employees
- Decision makers: CEO, CTO, COO, CPO, VP Engineering, VP Product, Founder, Director, Managing Director, Head of Engineering, Head of Product

OpenAI returns:

```json
{
  "score": 91,
  "qualified": true,
  "industry": "Fintech",
  "geography": "UK",
  "companySize": "50-200",
  "decisionMakerMatch": true,
  "reasoning": [
    "Fintech company",
    "Located in target geography",
    "Decision maker matches ICP",
    "Company size fits target range"
  ]
}
```

## HubSpot Behavior

When the score is 80 or higher:

1. Enrich the lead from the company and lead LinkedIn URLs.
2. Search HubSpot for an existing company by domain.
3. Create or update the company with website, industry, company LinkedIn URL, city, and owner.
4. Search for the contact by email if available, otherwise by name.
5. Find an email through configured enrichment providers if the lead has no email.
6. Create or update the contact with email, job title, contact LinkedIn URL, city, country/region, and owner.
7. Associate the contact with the company.
8. Create a task named `connect + enroll seq + assign owner`.

For unqualified leads, the app displays the analysis and skips HubSpot record creation.
