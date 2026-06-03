import { LeadWorkspace } from "@/components/lead-workspace";
import { SiteFooter } from "@/components/site-footer";
import { SupportButton } from "@/components/support-button";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";

export default function WorkspacePage() {
  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#eef3ff_0%,#f7f8fb_38%,#ffffff_100%)] dark:bg-[linear-gradient(180deg,#0f172a_0%,#020617_42%,#020617_100%)]">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-800">
          <div>
            <Link
              className="text-sm font-semibold text-blue-700 transition hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
              href="/"
            >
              LeadFit
            </Link>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-50 sm:text-4xl">
              Workspace
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              className="hidden rounded-md px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900 sm:inline-flex"
              href="/demo"
            >
              Single lead
            </Link>
            <Link
              className="hidden rounded-md px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900 sm:inline-flex"
              href="/"
            >
              Home
            </Link>
            <SupportButton />
            <ThemeToggle />
          </div>
        </header>

        <LeadWorkspace />
      </div>
      <SiteFooter />
    </main>
  );
}
