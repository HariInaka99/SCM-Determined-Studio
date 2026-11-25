import Link from "next/link";
import { MESSAGES } from "@/lib/messages";

export default function HomePage() {
  const showDevLinks = process.env.NODE_ENV !== "production";

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-violet-500 px-4 py-4 text-ink">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <p className="text-base font-semibold leading-6 text-ink">{MESSAGES.app.name}</p>
          <span className="rounded-[var(--radius-control)] bg-steel-100 px-3 py-1 text-xs font-semibold text-steel-700">
            Sistem Internal
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-10">
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
          <div className="border-b border-line bg-steel-100 px-6 py-3">
            <p className="text-sm font-semibold text-steel-700">
              Pencatatan Satu Pintu — Fase 1 (Design System)
            </p>
          </div>
          <div className="p-6">
            <h1 className="text-2xl font-semibold leading-8 text-ink">{MESSAGES.app.title}</h1>
            <p className="mt-2 max-w-2xl text-base leading-6 text-muted">
              {MESSAGES.app.description}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {showDevLinks ? (
                <>
                  <Link
                    href="/dev/tokens"
                    className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-violet-600 px-5 text-sm font-semibold text-surface transition-colors duration-150 hover:bg-violet-700"
                  >
                    Lihat Token Warna dan Tipografi
                  </Link>
                  <Link
                    href="/dev/komponen"
                    className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-orchid-700 px-5 text-sm font-semibold text-surface transition-colors duration-150 hover:bg-orchid-800"
                  >
                    Lihat Komponen Dasar
                  </Link>
                </>
              ) : null}
              <Link
                href="/api/health"
                className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-steel-700 bg-surface px-5 text-sm font-semibold text-steel-700 transition-colors duration-150 hover:bg-steel-50"
              >
                Cek Status Layanan
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
