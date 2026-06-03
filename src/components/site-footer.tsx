import Link from "next/link";

import { SupportButton } from "@/components/support-button";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-8 dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Link className="text-lg font-semibold text-slate-950 dark:text-slate-50" href="/">
              LeadFit
            </Link>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              AI-powered lead validation and HubSpot-ready enrichment.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-2">
            <Link className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900" href="/#product">
              Product
            </Link>
            <Link className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900" href="/demo">
              Demo
            </Link>
            <Link className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900" href="/demo/workspace">
              Workspace
            </Link>
            <Link className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900" href="/#setup">
              Setup
            </Link>
            <SupportButton />
          </nav>
        </div>
        <div className="flex flex-col justify-between gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500 dark:border-slate-900 dark:text-slate-400 sm:flex-row">
          <p>Built for SDRs and lead generation teams.</p>
          <p>OpenAI · People Data Labs · HubSpot CRM · © 2026 LeadFit</p>
        </div>
      </div>
    </footer>
  );
}
