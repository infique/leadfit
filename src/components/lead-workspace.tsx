"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

import { AnalyzeResponse, DuplicateReview, LeadFormData } from "@/lib/lead-schema";

const emptyLead: LeadFormData = {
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

type RowStatus = "draft" | "analyzing" | "ready" | "duplicate" | "created" | "error";

type LeadRow = {
  id: string;
  lead: LeadFormData;
  status: RowStatus;
  score?: number;
  qualified?: boolean;
  analysis?: AnalyzeResponse["analysis"];
  duplicateReview?: DuplicateReview;
  hubspotCompanyId?: string;
  hubspotContactId?: string;
  error?: string;
};

type FilterState = {
  industry: string;
  country: string;
  qualification: "all" | "qualified" | "not-qualified";
  status: "all" | RowStatus;
};

const storageKey = "leadfit-workspace-rows";

const columns: Array<{ key: keyof LeadFormData; label: string; width: string; placeholder?: string }> = [
  {
    key: "companyLinkedInUrl",
    label: "Company LinkedIn",
    placeholder: "https://www.linkedin.com/company/...",
    width: "min-w-[260px]"
  },
  {
    key: "linkedInUrl",
    label: "Lead LinkedIn",
    placeholder: "https://www.linkedin.com/in/...",
    width: "min-w-[260px]"
  },
  { key: "companyName", label: "Company", width: "min-w-[180px]" },
  { key: "websiteUrl", label: "Website", width: "min-w-[210px]" },
  { key: "companyIndustry", label: "Industry", width: "min-w-[180px]" },
  { key: "companyCountry", label: "Company Country", width: "min-w-[170px]" },
  { key: "contactFirstName", label: "First Name", width: "min-w-[140px]" },
  { key: "contactLastName", label: "Last Name", width: "min-w-[140px]" },
  { key: "contactEmail", label: "Email", width: "min-w-[220px]" },
  { key: "jobTitle", label: "Job Title", width: "min-w-[180px]" },
  { key: "contactCity", label: "City", width: "min-w-[140px]" },
  { key: "contactCountry", label: "Contact Country", width: "min-w-[170px]" }
];

export function LeadWorkspace() {
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [filters, setFilters] = useState<FilterState>({
    industry: "",
    country: "",
    qualification: "all",
    status: "all"
  });
  const [activeDuplicateRowId, setActiveDuplicateRowId] = useState<string | null>(null);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);

  useEffect(() => {
    const storedRows = window.localStorage.getItem(storageKey);

    if (storedRows) {
      try {
        const parsedRows = JSON.parse(storedRows) as LeadRow[];
        setRows(parsedRows.length ? parsedRows : [createRow()]);
      } catch {
        setRows([createRow()]);
      }
    } else {
      setRows([createRow()]);
    }

    setHasLoadedStorage(true);
  }, []);

  useEffect(() => {
    if (hasLoadedStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(rows));
    }
  }, [hasLoadedStorage, rows]);

  const industryOptions = useMemo(() => uniqueOptions(rows.map((row) => row.lead.companyIndustry)), [rows]);
  const countryOptions = useMemo(
    () => uniqueOptions(rows.flatMap((row) => [row.lead.companyCountry, row.lead.contactCountry])),
    [rows]
  );

  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        const industryMatch = !filters.industry || row.lead.companyIndustry === filters.industry;
        const countryMatch =
          !filters.country ||
          row.lead.companyCountry === filters.country ||
          row.lead.contactCountry === filters.country;
        const qualificationMatch =
          filters.qualification === "all" ||
          (filters.qualification === "qualified" && row.qualified === true) ||
          (filters.qualification === "not-qualified" && row.qualified === false);
        const statusMatch = filters.status === "all" || row.status === filters.status;

        return industryMatch && countryMatch && qualificationMatch && statusMatch;
      }),
    [filters, rows]
  );

  const totalQualified = rows.filter((row) => row.qualified).length;
  const totalReady = rows.filter((row) => row.status === "ready" || row.status === "duplicate").length;

  function updateRowLead(rowId: string, field: keyof LeadFormData, value: string) {
    setRows((currentRows) =>
      currentRows.map((row) =>
        row.id === rowId
          ? {
              ...row,
              lead: { ...row.lead, [field]: value },
              status: row.status === "created" ? "ready" : row.status,
              error: undefined
            }
          : row
      )
    );
  }

  function addRow() {
    setRows((currentRows) => [...currentRows, createRow()]);
  }

  function duplicateRow(row: LeadRow) {
    setRows((currentRows) => [
      ...currentRows,
      {
        ...row,
        id: createId(),
        status: "draft",
        score: undefined,
        qualified: undefined,
        analysis: undefined,
        duplicateReview: undefined,
        hubspotCompanyId: undefined,
        hubspotContactId: undefined,
        error: undefined
      }
    ]);
  }

  function removeRow(rowId: string) {
    setRows((currentRows) => {
      const nextRows = currentRows.filter((row) => row.id !== rowId);
      return nextRows.length ? nextRows : [createRow()];
    });
  }

  async function analyzeRow(rowId: string) {
    const row = rows.find((item) => item.id === rowId);

    if (!row) {
      return;
    }

    await submitRow(row, { syncHubSpot: false });
  }

  async function syncRow(rowId: string, confirmUpdate = false) {
    const row = rows.find((item) => item.id === rowId);

    if (!row) {
      return;
    }

    if (row.duplicateReview && !confirmUpdate) {
      setActiveDuplicateRowId(row.id);
      return;
    }

    await submitRow(row, { confirmUpdate, syncHubSpot: true });
  }

  async function submitRow(
    row: LeadRow,
    options: {
      confirmUpdate?: boolean;
      syncHubSpot: boolean;
    }
  ) {
    setActiveDuplicateRowId(null);
    setRows((currentRows) =>
      currentRows.map((item) =>
        item.id === row.id ? { ...item, status: "analyzing", error: undefined } : item
      )
    );

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...row.lead,
          confirmUpdate: options.confirmUpdate,
          syncHubSpot: options.syncHubSpot
        })
      });

      const payload = await response.json();

      if (!response.ok) {
        setRows((currentRows) =>
          currentRows.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  status: "error",
                  error: payload.message ?? "Unable to process this lead."
                }
              : item
          )
        );
        return;
      }

      const result = payload as AnalyzeResponse;
      const hasDuplicate = Boolean(result.duplicateReview);
      const hubspotHasSuccess = result.hubspot.steps.some((step) => step.status === "success");
      const nextStatus: RowStatus = options.syncHubSpot
        ? hubspotHasSuccess
          ? "created"
          : hasDuplicate
            ? "duplicate"
            : "ready"
        : hasDuplicate
          ? "duplicate"
          : "ready";

      setRows((currentRows) =>
        currentRows.map((item) =>
          item.id === row.id
            ? {
                ...item,
                lead: result.lead ?? item.lead,
                status: nextStatus,
                score: result.analysis.score,
                qualified: result.analysis.qualified,
                analysis: result.analysis,
                duplicateReview: result.duplicateReview,
                hubspotCompanyId: result.hubspot.companyId,
                hubspotContactId: result.hubspot.contactId,
                error: undefined
              }
            : item
        )
      );
    } catch {
      setRows((currentRows) =>
        currentRows.map((item) =>
          item.id === row.id
            ? { ...item, status: "error", error: "Network error. Please try again." }
            : item
        )
      );
    }
  }

  const activeDuplicateRow = rows.find((row) => row.id === activeDuplicateRowId);

  return (
    <section className="py-6">
      <div className="rounded-lg border border-slate-200 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-5 border-b border-slate-200 p-5 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">Batch lead validation</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
              Lead Workspace
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              Add LinkedIn URLs, analyze rows one by one, edit enriched data in-place, then create or update HubSpot records.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center sm:min-w-[360px]">
            <Stat label="Rows" value={rows.length.toString()} />
            <Stat label="Qualified" value={totalQualified.toString()} />
            <Stat label="Ready" value={totalReady.toString()} />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 xl:flex-row xl:items-end xl:justify-between">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SelectFilter
              label="Industry"
              onChange={(value) => setFilters((current) => ({ ...current, industry: value }))}
              options={industryOptions}
              value={filters.industry}
            />
            <SelectFilter
              label="Country"
              onChange={(value) => setFilters((current) => ({ ...current, country: value }))}
              options={countryOptions}
              value={filters.country}
            />
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                Qualification
              </span>
              <select
                className="mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-950"
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    qualification: event.target.value as FilterState["qualification"]
                  }))
                }
                value={filters.qualification}
              >
                <option value="all">All</option>
                <option value="qualified">Qualified</option>
                <option value="not-qualified">Not qualified</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                Status
              </span>
              <select
                className="mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-950"
                onChange={(event) =>
                  setFilters((current) => ({ ...current, status: event.target.value as FilterState["status"] }))
                }
                value={filters.status}
              >
                <option value="all">All</option>
                <option value="draft">Draft</option>
                <option value="ready">Ready</option>
                <option value="duplicate">Duplicate</option>
                <option value="created">Created</option>
                <option value="error">Error</option>
              </select>
            </label>
          </div>
          <button
            className="inline-flex h-10 items-center justify-center rounded-md bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-800"
            onClick={addRow}
            type="button"
          >
            Add row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.08em] text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th className="sticky left-0 z-10 min-w-[220px] border-b border-r border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                  Actions
                </th>
                <th className="min-w-[110px] border-b border-r border-slate-200 px-3 py-3 dark:border-slate-800">
                  Score
                </th>
                <th className="min-w-[130px] border-b border-r border-slate-200 px-3 py-3 dark:border-slate-800">
                  Status
                </th>
                {columns.map((column) => (
                  <th
                    className={`${column.width} border-b border-r border-slate-200 px-3 py-3 dark:border-slate-800`}
                    key={column.key}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr className="border-b border-slate-100 dark:border-slate-900" key={row.id}>
                  <td className="sticky left-0 z-10 border-r border-slate-100 bg-white px-3 py-3 align-top dark:border-slate-900 dark:bg-slate-950">
                    <RowActions
                      onAnalyze={() => void analyzeRow(row.id)}
                      onDuplicate={() => duplicateRow(row)}
                      onRemove={() => removeRow(row.id)}
                      onSync={() => void syncRow(row.id)}
                      row={row}
                    />
                  </td>
                  <td className="border-r border-slate-100 px-3 py-3 align-top dark:border-slate-900">
                    <ScoreBadge qualified={row.qualified} score={row.score} />
                  </td>
                  <td className="border-r border-slate-100 px-3 py-3 align-top dark:border-slate-900">
                    <StatusBadge status={row.status} />
                    {row.error ? <p className="mt-2 text-xs leading-5 text-red-600 dark:text-red-300">{row.error}</p> : null}
                    {row.duplicateReview ? (
                      <p className="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300">HubSpot duplicate found</p>
                    ) : null}
                  </td>
                  {columns.map((column) => (
                    <td className="border-r border-slate-100 px-2 py-2 align-top dark:border-slate-900" key={column.key}>
                      <input
                        className="h-9 w-full rounded-md border border-transparent bg-transparent px-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-200 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100 dark:text-slate-100 dark:placeholder:text-slate-600 dark:hover:border-slate-800 dark:hover:bg-slate-900 dark:focus:border-blue-400 dark:focus:bg-slate-950 dark:focus:ring-blue-950"
                        onChange={(event) => updateRowLead(row.id, column.key, event.target.value)}
                        placeholder={column.placeholder}
                        value={row.lead[column.key]}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!filteredRows.length ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No rows match these filters.
          </div>
        ) : null}
      </div>

      {activeDuplicateRow?.duplicateReview ? (
        <WorkspaceDuplicateModal
          isLoading={activeDuplicateRow.status === "analyzing"}
          onCancel={() => setActiveDuplicateRowId(null)}
          onConfirm={() => void syncRow(activeDuplicateRow.id, true)}
          review={activeDuplicateRow.duplicateReview}
        />
      ) : null}
    </section>
  );
}

function RowActions({
  onAnalyze,
  onDuplicate,
  onRemove,
  onSync,
  row
}: {
  onAnalyze: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onSync: () => void;
  row: LeadRow;
}) {
  const isBusy = row.status === "analyzing";
  const canAnalyze = Boolean(
    (row.lead.companyLinkedInUrl || row.lead.websiteUrl) &&
      (row.lead.linkedInUrl || row.lead.contactFirstName)
  );
  const canSync = row.qualified === true && row.status !== "created";

  return (
    <div className="flex min-w-[190px] flex-wrap gap-2">
      <button
        className="inline-flex h-8 items-center justify-center rounded-md bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
        disabled={isBusy || !canAnalyze}
        onClick={onAnalyze}
        type="button"
      >
        {isBusy ? "Working" : "Analyze"}
      </button>
      <button
        className="inline-flex h-8 items-center justify-center rounded-md bg-blue-700 px-3 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
        disabled={isBusy || !canSync}
        onClick={onSync}
        type="button"
      >
        HubSpot
      </button>
      <button
        className="inline-flex h-8 items-center justify-center rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
        disabled={isBusy}
        onClick={onDuplicate}
        type="button"
      >
        Copy
      </button>
      <button
        className="inline-flex h-8 items-center justify-center rounded-md border border-red-200 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
        disabled={isBusy}
        onClick={onRemove}
        type="button"
      >
        Delete
      </button>
    </div>
  );
}

function SelectFilter({
  label,
  onChange,
  options,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        {label}
      </span>
      <select
        className="mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-950"
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value)}
        value={value}
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-lg font-semibold text-slate-950 dark:text-slate-50">{value}</p>
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

function ScoreBadge({ qualified, score }: { qualified?: boolean; score?: number }) {
  if (score === undefined) {
    return <span className="text-xs text-slate-400">Not analyzed</span>;
  }

  return (
    <span
      className={
        qualified
          ? "inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          : "inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300"
      }
    >
      {score}/100
    </span>
  );
}

function StatusBadge({ status }: { status: RowStatus }) {
  const labels: Record<RowStatus, string> = {
    analyzing: "Analyzing",
    created: "Created",
    draft: "Draft",
    duplicate: "Duplicate",
    error: "Error",
    ready: "Ready"
  };

  const classes: Record<RowStatus, string> = {
    analyzing: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    created: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    draft: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    duplicate: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    error: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
    ready: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
  };

  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${classes[status]}`}>{labels[status]}</span>;
}

function WorkspaceDuplicateModal({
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
          This company or lead already exists in HubSpot. Update it with the data from this row?
        </p>
        <div className="mt-4 space-y-3">
          {review.company ? <DuplicateItem label="Company" message={review.company.message} id={review.company.id} /> : null}
          {review.contact ? <DuplicateItem label="Contact" message={review.contact.message} id={review.contact.id} /> : null}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            className="inline-flex h-11 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
            disabled={isLoading}
            onClick={onCancel}
            type="button"
          >
            Leave unchanged
          </button>
          <button
            className="inline-flex h-11 items-center justify-center rounded-md bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:bg-slate-300"
            disabled={isLoading}
            onClick={onConfirm}
            type="button"
          >
            {isLoading ? "Updating..." : "Update existing"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DuplicateItem({ id, label, message }: { id: string; label: string; message: string }) {
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900 dark:bg-amber-950">
      <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{label}</p>
      <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">{message}</p>
      <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">ID: {id}</p>
    </div>
  );
}

function createRow(): LeadRow {
  return {
    id: createId(),
    lead: { ...emptyLead },
    status: "draft"
  };
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function uniqueOptions(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).sort((first, second) =>
    first.localeCompare(second)
  );
}
