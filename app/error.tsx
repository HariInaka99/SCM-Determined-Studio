"use client";

import Link from "next/link";
import { MESSAGES } from "@/lib/messages";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
        <div className="border-b border-line bg-danger-bg px-6 py-3">
          <p className="text-sm font-semibold text-danger-fg">{MESSAGES.errorPage.title}</p>
        </div>
        <div className="p-6">
          <h1 className="text-2xl font-semibold leading-8 text-ink">{MESSAGES.errorPage.title}</h1>
          <p className="mt-2 text-base leading-6 text-muted">{MESSAGES.errorPage.description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-[var(--radius-control)] bg-violet-600 px-5 text-sm font-semibold text-surface transition-colors duration-150 hover:bg-violet-700"
            >
              {MESSAGES.common.retry}
            </button>
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-steel-700 bg-surface px-5 text-sm font-semibold text-steel-700 transition-colors duration-150 hover:bg-steel-50"
            >
              {MESSAGES.common.backHome}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
