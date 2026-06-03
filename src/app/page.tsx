import { ThemeToggle } from "@/components/theme-toggle";
import { SupportButton } from "@/components/support-button";
import { SiteFooter } from "@/components/site-footer";
import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <section className="relative min-h-[88vh] overflow-hidden">
        <Image
          alt="AI sales workflow with CRM enrichment panels"
          className="object-cover"
          fill
          priority
          src="/images/hero-workflow.png"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(2,6,23,0.88)_0%,rgba(2,6,23,0.68)_42%,rgba(2,6,23,0.18)_100%)]" />

        <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <Link className="text-sm font-semibold text-white" href="/">
            LeadFit
          </Link>
          <nav className="flex items-center gap-2">
            <a className="hidden rounded-md px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 sm:inline-flex" href="#product">
              Product
            </a>
            <a className="hidden rounded-md px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 sm:inline-flex" href="#setup">
              Setup
            </a>
            <Link className="rounded-md px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10" href="/demo">
              Demo
            </Link>
            <Link className="hidden rounded-md px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 sm:inline-flex" href="/demo/workspace">
              Workspace
            </Link>
            <SupportButton />
            <ThemeToggle />
          </nav>
        </header>

        <div className="relative z-10 mx-auto flex min-h-[calc(88vh-80px)] w-full max-w-7xl items-center px-4 pb-20 pt-12 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h1 className="text-5xl font-semibold tracking-tight text-white sm:text-6xl">
              Qualify LinkedIn leads before they enter HubSpot.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-200">
              Paste a company and lead LinkedIn URL, enrich the record, validate ICP fit, review the data, and create clean HubSpot records with duplicate protection.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                className="inline-flex h-12 items-center justify-center rounded-md bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-500"
                href="/demo"
              >
                Try demo
              </Link>
              <Link
                className="inline-flex h-12 items-center justify-center rounded-md border border-white/35 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
                href="/demo/workspace"
              >
                Open workspace
              </Link>
              <a
                className="inline-flex h-12 items-center justify-center rounded-md border border-white/35 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
                href="#product"
              >
                See product
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="border-b border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
          <Feature title="LinkedIn-first input" text="Start with the two URLs SDRs already have. The app enriches company, contact, email, location, and role data before CRM creation." />
          <Feature title="ICP validation" text="AI scores the lead against target industries, geography, company size, and decision-maker fit with readable reasoning." />
          <Feature title="HubSpot-safe workflow" text="Preview every field, detect duplicates by domain, LinkedIn URL, or email, then create or update records deliberately." />
        </div>
      </section>

      <section id="setup" className="bg-slate-50 py-16 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
              Built for a cleaner SDR handoff.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
              The demo connects OpenAI enrichment, ICP scoring, duplicate checks, editable preview, and HubSpot company/contact/task creation into one focused workflow.
            </p>
          </div>
          <div className="grid gap-3">
            {["OpenAI structured ICP analysis", "People Data Labs email and profile enrichment", "HubSpot company, contact, association, and task creation", "Editable preview before CRM write"].map((item) => (
              <div className="rounded-md border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100" key={item}>
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function Feature({ text, title }: { text: string; title: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold text-slate-950 dark:text-slate-50">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{text}</p>
    </div>
  );
}
