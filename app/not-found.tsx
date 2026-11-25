import Link from "next/link";
import { MESSAGES } from "@/lib/messages";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
        <div className="border-b border-line bg-steel-100 px-6 py-3">
          <p className="text-sm font-semibold text-steel-700">Kode {MESSAGES.notFound.code}</p>
        </div>
        <div className="p-6">
          <h1 className="text-2xl font-semibold leading-8 text-ink">{MESSAGES.notFound.title}</h1>
          <p className="mt-2 text-base leading-6 text-muted">{MESSAGES.notFound.description}</p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-violet-600 px-5 text-sm font-semibold text-surface transition-colors duration-150 hover:bg-violet-700"
            >
              {MESSAGES.common.backHome}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
