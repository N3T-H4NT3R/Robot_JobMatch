import Link from "next/link";
import { HeartPulse, Mail, Phone, Send, Smartphone } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="mt-auto overflow-hidden border-t border-white/10 bg-[linear-gradient(135deg,#172b21_0%,#203b2e_55%,#294b38_100%)] text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-9 lg:grid-cols-[0.9fr_1.6fr] lg:gap-16">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5 text-lg font-bold text-white">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-primary-100 ring-1 ring-inset ring-white/10">
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              </span>
              Rohobot
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">
              Rohobot Job Creation Initiative, connecting healthcare professionals and organizations across Ethiopia.
            </p>
            <p className="mt-6 text-xs font-medium uppercase tracking-[0.16em] text-primary-200/80">
              Careers · Community · Connection
            </p>
          </div>

          <div>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-200">Get in touch</p>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-white">Contact Rohobot</h2>
              </div>
              <p className="text-sm text-white/55">We&apos;re here to help you connect.</p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <a href="tel:+251999853506" className="group inline-flex min-w-0 items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3.5 text-sm text-white transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.1]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-primary-200">
                  <Phone className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0"><span className="block text-xs text-white/55">Phone</span><span className="mt-0.5 block font-semibold tracking-wide">+251 99 985 3506</span></span>
              </a>
              <a href="tel:+251999853406" className="group inline-flex min-w-0 items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3.5 text-sm text-white transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.1]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-primary-200">
                  <Smartphone className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0"><span className="block text-xs text-white/55">Mobile</span><span className="mt-0.5 block font-semibold tracking-wide">+251 99 985 3406</span></span>
              </a>
              <a href="mailto:heranasefa21@gmail.com" className="group inline-flex min-w-0 items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3.5 text-sm text-white transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.1] sm:col-span-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-primary-200">
                  <Mail className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0"><span className="block text-xs text-white/55">Email</span><span className="mt-0.5 block break-all font-semibold">heranasefa21@gmail.com</span></span>
              </a>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <span className="mr-1 text-xs font-medium text-white/55">Follow Rohobot</span>
              <a href="https://www.linkedin.com/company/rohobot-home-based-health-care-service/" target="_blank" rel="noreferrer" aria-label="Rohobot on LinkedIn" title="Rohobot on LinkedIn" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.055] text-white/80 transition hover:-translate-y-0.5 hover:bg-white/15 hover:text-white">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current" aria-hidden="true"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM3.56 9h3.56v11.45H3.56V9Z" /></svg>
              </a>
              <span aria-label="Telegram profile not provided" title="Telegram profile not provided" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.035] text-white/35">
                <Send className="h-[17px] w-[17px]" aria-hidden="true" />
              </span>
              <span aria-label="TikTok profile not provided" title="TikTok profile not provided" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.035] text-white/35">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.32V2h-3.53v13.67a2.9 2.9 0 0 1-2.9 2.74 2.9 2.9 0 0 1-2.9-2.9 2.9 2.9 0 0 1 2.9-2.9c.3 0 .59.05.86.13V9.14a6.4 6.4 0 0 0-.86-.06A6.43 6.43 0 1 0 15.82 15V8.01a8.28 8.28 0 0 0 4.84 1.55V6.03a4.85 4.85 0 0 1-1.07-.12Z" /></svg>
              </span>
            </div>
          </div>
        </div>

        <div className="mt-9 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} Rohobot Job Creation Initiative.</p>
          <p>Addis Ababa, Ethiopia</p>
        </div>
      </div>
    </footer>
  );
}
