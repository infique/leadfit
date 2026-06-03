"use client";

import { FormEvent, useMemo, useState } from "react";

import { AnalyzeResponse, DuplicateReview, LeadFormData } from "@/lib/lead-schema";

const initialForm: LeadFormData = {
  companyName: "",
  websiteUrl: "",
  companyLinkedInUrl: "",
  companyIndustry: "",
  companyCity: "",
  companyCountry: "",
  contactFirstName: "",
  contactLastName: "",
  contactEmail: "",
  jobTitle: "",
  linkedInUrl: "",
  contactCity: "",
  contactCountry: "",
  notes: ""
};

type FieldName = keyof LeadFormData;

export function LeadQualificationForm() {
  const [form, setForm] = useState<LeadFormData>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [previewLead, setPreviewLead] = useState<LeadFormData | null>(null);
  const [serverError, setServerError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);

  const canSubmit = useMemo(
    () =>
      (form.companyLinkedInUrl.trim() || form.websiteUrl.trim()) &&
      (form.linkedInUrl.trim() || form.contactFirstName.trim()),
    [form.companyLinkedInUrl, form.contactFirstName, form.linkedInUrl, form.websiteUrl]
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitLead({ syncHubSpot: false });
  }

  async function submitLead({
    confirmUpdate = false,
    syncHubSpot = false
  }: {
    confirmUpdate?: boolean;
    syncHubSpot?: boolean;
  }) {
    setServerError("");
    setErrors({});
    setIsDuplicateModalOpen(false);
    if (!syncHubSpot) {
      setResult(null);
      setPreviewLead(null);
    }
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...(syncHubSpot && previewLead ? previewLead : form),
          confirmUpdate,
          syncHubSpot
        })
      });

      const payload = await response.json();

      if (!response.ok) {
        setErrors(payload.errors ?? {});
        setServerError(payload.message ?? "Unable to analyze lead.");
        return;
      }

      const nextResult = payload as AnalyzeResponse;
      setResult(nextResult);
      setPreviewLead(nextResult.lead ?? null);
      setIsDuplicateModalOpen(Boolean(syncHubSpot && nextResult.duplicateReview && !confirmUpdate));
    } catch {
      setServerError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function updateField(name: FieldName, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function updatePreviewField(name: FieldName, value: string) {
    setPreviewLead((current) => current ? { ...current, [name]: value } : current);
  }

  function handleCreateHubSpot() {
    if (result?.duplicateReview) {
      setIsDuplicateModalOpen(true);
      return;
    }

    void submitLead({ syncHubSpot: true });
  }

  return (
    <div className="grid flex-1 gap-6 py-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(420px,1fr)]">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-950 sm:p-6">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950 dark:text-slate-50">Lead details</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Paste LinkedIn links and enrich the rest.</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            MVP
          </span>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              error={errors.companyLinkedInUrl}
              label="Company LinkedIn URL"
              name="companyLinkedInUrl"
              onChange={updateField}
              placeholder="https://www.linkedin.com/company/name"
              required
              type="url"
              value={form.companyLinkedInUrl}
            />
            <TextField
              error={errors.linkedInUrl}
              label="Lead LinkedIn URL"
              name="linkedInUrl"
              onChange={updateField}
              placeholder="https://www.linkedin.com/in/name"
              required
              type="url"
              value={form.linkedInUrl}
            />
          </div>

          <label className="block">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Notes</span>
            <textarea
              className="mt-2 min-h-28 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:ring-blue-950"
              name="notes"
              onChange={(event) => updateField("notes", event.target.value)}
              placeholder="Any context from research or outreach."
              value={form.notes}
            />
          </label>

          <details className="rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-100">
              Optional manual overrides
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField
                error={errors.companyName}
                label="Company Name"
                name="companyName"
                onChange={updateField}
                value={form.companyName}
              />
              <TextField
                error={errors.websiteUrl}
                label="Website URL"
                name="websiteUrl"
                onChange={updateField}
                placeholder="https://example.com"
                type="url"
                value={form.websiteUrl}
              />
              <TextField
                error={errors.companyCity}
                label="Company City"
                name="companyCity"
                onChange={updateField}
                value={form.companyCity}
              />
              <TextField
                error={errors.companyIndustry}
                label="Company Industry"
                name="companyIndustry"
                onChange={updateField}
                value={form.companyIndustry}
              />
              <TextField
                error={errors.companyCountry}
                label="Company Country/Region"
                name="companyCountry"
                onChange={updateField}
                value={form.companyCountry}
              />
              <TextField
                error={errors.contactFirstName}
                label="Contact First Name"
                name="contactFirstName"
                onChange={updateField}
                value={form.contactFirstName}
              />
              <TextField
                error={errors.contactLastName}
                label="Contact Last Name"
                name="contactLastName"
                onChange={updateField}
                value={form.contactLastName}
              />
              <TextField
                error={errors.contactEmail}
                label="Email"
                name="contactEmail"
                onChange={updateField}
                type="email"
                value={form.contactEmail}
              />
              <TextField
                error={errors.jobTitle}
                label="Job Title"
                name="jobTitle"
                onChange={updateField}
                value={form.jobTitle}
              />
              <TextField
                error={errors.contactCity}
                label="Contact City"
                name="contactCity"
                onChange={updateField}
                value={form.contactCity}
              />
              <TextField
                error={errors.contactCountry}
                label="Country/Region"
                name="contactCountry"
                onChange={updateField}
                value={form.contactCountry}
              />
            </div>
          </details>

          {serverError ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {serverError}
            </div>
          ) : null}

          <button
            className="inline-flex h-12 w-full items-center justify-center rounded-md bg-blue-700 px-5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700 sm:w-auto"
            disabled={isLoading || !canSubmit}
            type="submit"
          >
            {isLoading ? "Analyzing..." : "Analyze & Preview Lead"}
          </button>
        </form>
      </section>

      <ResultsPanel
        isLoading={isLoading}
        onCreateHubSpot={handleCreateHubSpot}
        onPreviewChange={updatePreviewField}
        previewLead={previewLead}
        result={result}
      />
      {result?.duplicateReview && isDuplicateModalOpen ? (
        <DuplicateReviewModal
          isLoading={isLoading}
          onCancel={() => setIsDuplicateModalOpen(false)}
          onConfirm={() => void submitLead({ confirmUpdate: true, syncHubSpot: true })}
          review={result.duplicateReview}
        />
      ) : null}
    </div>
  );
}

function TextField({
  error,
  label,
  name,
  onChange,
  placeholder,
  required,
  type = "text",
  value
}: {
  error?: string;
  label: string;
  name: FieldName;
  onChange: (name: FieldName, value: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      <input
        className="mt-2 h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:ring-blue-950"
        name={name}
        onChange={(event) => onChange(name, event.target.value)}
        placeholder={placeholder}
        type={type}
        value={value}
      />
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : null}
    </label>
  );
}

function ResultsPanel({
  isLoading,
  onCreateHubSpot,
  onPreviewChange,
  previewLead,
  result
}: {
  isLoading: boolean;
  onCreateHubSpot: () => void;
  onPreviewChange: (name: FieldName, value: string) => void;
  previewLead: LeadFormData | null;
  result: AnalyzeResponse | null;
}) {
  if (isLoading) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-soft dark:border-slate-800 dark:bg-slate-950">
        <div className="h-5 w-36 animate-pulse rounded bg-slate-200" />
        <div className="mt-8 space-y-4">
          <div className="h-24 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          <div className="h-32 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
          <div className="h-28 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="flex min-h-[480px] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-950">
        <div className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-lg font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            AI
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-950 dark:text-slate-50">Analysis will appear here</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Submit a lead to see ICP fit, qualification reasoning, and HubSpot sync status.
          </p>
        </div>
      </section>
    );
  }

  const { analysis, hubspot } = result;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-950 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">ICP Score</p>
          <div className="mt-1 flex items-end gap-3">
            <span className="text-5xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
              {analysis.score}
            </span>
            <span className="pb-2 text-sm font-medium text-slate-500 dark:text-slate-400">/100</span>
          </div>
        </div>
        <span
          className={
            analysis.qualified
              ? "rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
              : "rounded-full bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300"
          }
        >
          {analysis.qualified ? "✓ Qualified" : "Not Qualified"}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Metric label="Industry" value={analysis.industry} />
        <Metric label="Geography" value={analysis.geography} />
        <Metric label="Estimated Company Size" value={analysis.companySize} />
      </div>

      <div className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/70">
        <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">Reasoning</h3>
        <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
          {analysis.reasoning.map((reason, index) => (
            <li className="flex gap-2" key={`${reason}-${index}`}>
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      </div>

      {analysis.qualified && previewLead ? (
        <HubSpotPreview
          lead={previewLead}
          onChange={onPreviewChange}
          onCreate={onCreateHubSpot}
          result={result}
        />
      ) : null}

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">HubSpot</h3>
        <div className="mt-3 space-y-3">
          {hubspot.steps.map((step, index) => (
            <div
              className="flex items-start justify-between gap-4 rounded-md border border-slate-200 px-4 py-3 dark:border-slate-800"
              key={`${step.label}-${step.message}-${step.id ?? index}`}
            >
              <div>
                <p className="text-sm font-medium text-slate-950 dark:text-slate-100">
                  {step.status === "success" ? "✓ " : ""}
                  {step.message}
                </p>
                {step.id ? <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">ID: {step.id}</p> : null}
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {step.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HubSpotPreview({
  lead,
  onChange,
  onCreate,
  result
}: {
  lead: LeadFormData;
  onChange: (name: FieldName, value: string) => void;
  onCreate: () => void;
  result: AnalyzeResponse;
}) {
  const actionLabel = result.duplicateReview
    ? "Update existing HubSpot records"
    : "Create HubSpot records";

  return (
    <div className="mt-6 rounded-md border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/50">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
            HubSpot preview
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Review and edit the data before writing anything to HubSpot.
          </p>
        </div>
        {result.duplicateReview ? (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Duplicate found
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid gap-5">
        <PreviewSection title="Company">
          <PreviewField label="Company Name" name="companyName" onChange={onChange} value={lead.companyName} />
          <PreviewField label="Website URL" name="websiteUrl" onChange={onChange} value={lead.websiteUrl} />
          <PreviewField label="Company LinkedIn URL" name="companyLinkedInUrl" onChange={onChange} value={lead.companyLinkedInUrl} />
          <PreviewField label="Industry" name="companyIndustry" onChange={onChange} value={lead.companyIndustry} />
          <PreviewField label="City" name="companyCity" onChange={onChange} value={lead.companyCity} />
          <PreviewField label="Country/Region" name="companyCountry" onChange={onChange} value={lead.companyCountry} />
        </PreviewSection>

        <PreviewSection title="Contact">
          <PreviewField label="First Name" name="contactFirstName" onChange={onChange} value={lead.contactFirstName} />
          <PreviewField label="Last Name" name="contactLastName" onChange={onChange} value={lead.contactLastName} />
          <PreviewField label="Email" name="contactEmail" onChange={onChange} type="email" value={lead.contactEmail} />
          <PreviewField label="Job Title" name="jobTitle" onChange={onChange} value={lead.jobTitle} />
          <PreviewField label="Lead LinkedIn URL" name="linkedInUrl" onChange={onChange} value={lead.linkedInUrl} />
          <PreviewField label="City" name="contactCity" onChange={onChange} value={lead.contactCity} />
          <PreviewField label="Country/Region" name="contactCountry" onChange={onChange} value={lead.contactCountry} />
        </PreviewSection>
      </div>

      <button
        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-md bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-800 sm:w-auto"
        onClick={onCreate}
        type="button"
      >
        {actionLabel}
      </button>
    </div>
  );
}

function PreviewSection({
  children,
  title
}: {
  children: React.ReactNode;
  title: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-800 dark:text-blue-300">
        {title}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function PreviewField({
  label,
  name,
  onChange,
  type = "text",
  value
}: {
  label: string;
  name: FieldName;
  onChange: (name: FieldName, value: string) => void;
  type?: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <input
        className="mt-1 h-10 w-full rounded-md border border-blue-200 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-blue-900 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-950"
        onChange={(event) => onChange(name, event.target.value)}
        type={type}
        value={value}
      />
    </label>
  );
}

function DuplicateReviewModal({
  isLoading,
  onCancel,
  onConfirm,
  review
}: {
  isLoading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  review: DuplicateReview;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">Existing HubSpot record found</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          This company or lead already exists in HubSpot. Do you want to update the existing
          record with the latest enriched data?
        </p>

        <div className="mt-4 space-y-3">
          {review.company ? (
            <DuplicateRow label="Company" message={review.company.message} id={review.company.id} />
          ) : null}
          {review.contact ? (
            <DuplicateRow label="Contact" message={review.contact.message} id={review.contact.id} />
          ) : null}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            className="inline-flex h-11 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
            disabled={isLoading}
            onClick={onCancel}
            type="button"
          >
            No, leave unchanged
          </button>
          <button
            className="inline-flex h-11 items-center justify-center rounded-md bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:bg-slate-300"
            disabled={isLoading}
            onClick={onConfirm}
            type="button"
          >
            {isLoading ? "Updating..." : "Update existing records"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DuplicateRow({ id, label, message }: { id: string; label: string; message: string }) {
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900 dark:bg-amber-950">
      <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{label}</p>
      <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">{message}</p>
      <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">ID: {id}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-4 dark:border-slate-800">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-100">{value}</p>
    </div>
  );
}
