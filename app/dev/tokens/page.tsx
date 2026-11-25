import { notFound } from "next/navigation";
import { meter, rupiah } from "@/lib/format";

type Swatch = {
  token: string;
  swatchClass: string;
  textClass: string;
  note: string;
};

const VIOLET_SWATCHES: Swatch[] = [
  { token: "violet-50", swatchClass: "bg-violet-50", textClass: "text-ink", note: "Sorot ringan" },
  {
    token: "violet-100",
    swatchClass: "bg-violet-100",
    textClass: "text-violet-700",
    note: "Item aktif & lencana",
  },
  {
    token: "violet-200",
    swatchClass: "bg-violet-200",
    textClass: "text-ink",
    note: "Garis lembut",
  },
  {
    token: "violet-300",
    swatchClass: "bg-violet-300",
    textClass: "text-ink",
    note: "Aksen sekunder",
  },
  {
    token: "violet-400",
    swatchClass: "bg-violet-400",
    textClass: "text-ink",
    note: "Sorot menengah",
  },
  {
    token: "violet-500",
    swatchClass: "bg-violet-500",
    textClass: "text-ink",
    note: "Dasar 40% (top bar, teks ink)",
  },
  {
    token: "violet-600",
    swatchClass: "bg-violet-600",
    textClass: "text-surface",
    note: "Tombol utama (teks putih)",
  },
  {
    token: "violet-700",
    swatchClass: "bg-violet-700",
    textClass: "text-surface",
    note: "Hover, tautan, kontur fokus",
  },
  {
    token: "violet-800",
    swatchClass: "bg-violet-800",
    textClass: "text-surface",
    note: "Tekan kuat",
  },
  {
    token: "violet-900",
    swatchClass: "bg-violet-900",
    textClass: "text-surface",
    note: "Gelap penuh",
  },
];

const STEEL_SWATCHES: Swatch[] = [
  { token: "steel-50", swatchClass: "bg-steel-50", textClass: "text-ink", note: "Hover lembut" },
  {
    token: "steel-100",
    swatchClass: "bg-steel-100",
    textClass: "text-steel-700",
    note: "Header tabel & pita kartu",
  },
  { token: "steel-200", swatchClass: "bg-steel-200", textClass: "text-ink", note: "Garis panel" },
  {
    token: "steel-300",
    swatchClass: "bg-steel-300",
    textClass: "text-ink",
    note: "Sekat menengah",
  },
  {
    token: "steel-400",
    swatchClass: "bg-steel-400",
    textClass: "text-ink",
    note: "Permukaan pendukung",
  },
  {
    token: "steel-500",
    swatchClass: "bg-steel-500",
    textClass: "text-ink",
    note: "Dasar 40% (navigasi, teks ink)",
  },
  {
    token: "steel-600",
    swatchClass: "bg-steel-600",
    textClass: "text-surface",
    note: "Hiasan saja (bukan teks putih)",
  },
  {
    token: "steel-700",
    swatchClass: "bg-steel-700",
    textClass: "text-surface",
    note: "Teks & garis tombol sekunder",
  },
  {
    token: "steel-800",
    swatchClass: "bg-steel-800",
    textClass: "text-surface",
    note: "Tekan sekunder",
  },
  {
    token: "steel-900",
    swatchClass: "bg-steel-900",
    textClass: "text-surface",
    note: "Gelap penuh",
  },
];

const ORCHID_SWATCHES: Swatch[] = [
  { token: "orchid-50", swatchClass: "bg-orchid-50", textClass: "text-ink", note: "Latar tipis" },
  {
    token: "orchid-100",
    swatchClass: "bg-orchid-100",
    textClass: "text-orchid-700",
    note: "Lencana tahap produksi",
  },
  { token: "orchid-200", swatchClass: "bg-orchid-200", textClass: "text-ink", note: "Garis aksen" },
  { token: "orchid-300", swatchClass: "bg-orchid-300", textClass: "text-ink", note: "Aksen lunak" },
  {
    token: "orchid-400",
    swatchClass: "bg-orchid-400",
    textClass: "text-ink",
    note: "Aksen menengah",
  },
  {
    token: "orchid-500",
    swatchClass: "bg-orchid-500",
    textClass: "text-ink",
    note: "Dasar 20% (grafik, teks ink)",
  },
  {
    token: "orchid-600",
    swatchClass: "bg-orchid-600",
    textClass: "text-surface",
    note: "Aksen gelap",
  },
  {
    token: "orchid-700",
    swatchClass: "bg-orchid-700",
    textClass: "text-surface",
    note: "CTA kunci (satu per layar)",
  },
  {
    token: "orchid-800",
    swatchClass: "bg-orchid-800",
    textClass: "text-surface",
    note: "Hover CTA kunci",
  },
  {
    token: "orchid-900",
    swatchClass: "bg-orchid-900",
    textClass: "text-surface",
    note: "Gelap penuh",
  },
];

const CONTRAST_SAMPLES = [
  {
    label: "ink di atas surface",
    ratio: "16,74:1",
    boxClass: "bg-surface text-ink border border-line",
  },
  {
    label: "muted di atas surface",
    ratio: "6,83:1",
    boxClass: "bg-surface text-muted border border-line",
  },
  { label: "ink di atas violet-500", ratio: "4,63:1", boxClass: "bg-violet-500 text-ink" },
  { label: "ink di atas steel-500", ratio: "6,79:1", boxClass: "bg-steel-500 text-ink" },
  { label: "ink di atas orchid-500", ratio: "4,79:1", boxClass: "bg-orchid-500 text-ink" },
  { label: "putih di atas violet-600", ratio: "5,85:1", boxClass: "bg-violet-600 text-surface" },
  { label: "putih di atas orchid-700", ratio: "7,00:1", boxClass: "bg-orchid-700 text-surface" },
  {
    label: "violet-700 di atas violet-100",
    ratio: "6,30:1",
    boxClass: "bg-violet-100 text-violet-700",
  },
  {
    label: "steel-700 di atas steel-100",
    ratio: "4,84:1",
    boxClass: "bg-steel-100 text-steel-700",
  },
  {
    label: "success-fg di atas success-bg",
    ratio: "6,42:1",
    boxClass: "bg-success-bg text-success-fg",
  },
  {
    label: "warning-fg di atas warning-bg",
    ratio: "6,72:1",
    boxClass: "bg-warning-bg text-warning-fg",
  },
  {
    label: "danger-fg di atas danger-bg",
    ratio: "6,38:1",
    boxClass: "bg-danger-bg text-danger-fg",
  },
];

function SwatchGroup({
  title,
  shareLabel,
  swatches,
}: {
  title: string;
  shareLabel: string;
  swatches: Swatch[];
}) {
  return (
    <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-steel-100 px-4 py-3">
        <h2 className="text-base font-semibold leading-6 text-ink">{title}</h2>
        <span className="rounded-[var(--radius-control)] bg-surface px-2.5 py-1 text-xs font-semibold text-steel-700 border border-line">
          {shareLabel}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 lg:grid-cols-5">
        {swatches.map((item) => (
          <div
            key={item.token}
            className="overflow-hidden rounded-[var(--radius-control)] border border-line"
          >
            <div
              className={`${item.swatchClass} ${item.textClass} px-3 py-4 text-sm font-semibold`}
            >
              {item.token}
            </div>
            <div className="bg-surface px-3 py-2 text-xs leading-4 text-muted">{item.note}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function DevTokensPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-violet-500 px-4 py-4 text-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink">
              Pratinjau Sementara (P1-01)
            </p>
            <h1 className="text-2xl font-semibold leading-8 text-ink">
              Token Warna 20/40/40 dan Tipografi
            </h1>
          </div>
          <span className="inline-flex min-h-12 items-center rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface">
            Dihapus di P1-05
          </span>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
          <div className="border-b border-line bg-steel-100 px-4 py-3">
            <h2 className="text-base font-semibold leading-6 text-ink">
              Proporsi Merek dan Aturan Kontras
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
            <div className="rounded-[var(--radius-control)] bg-violet-500 p-4 text-ink">
              <p className="text-sm font-semibold">Violet — 40%</p>
              <p className="mt-1 text-sm">Top bar, tombol utama (600), tautan dan fokus (700).</p>
            </div>
            <div className="rounded-[var(--radius-control)] bg-steel-500 p-4 text-ink">
              <p className="text-sm font-semibold">Steel — 40%</p>
              <p className="mt-1 text-sm">Sidebar, bottom-nav, header tabel, pita panel.</p>
            </div>
            <div className="rounded-[var(--radius-control)] bg-orchid-500 p-4 text-ink">
              <p className="text-sm font-semibold">Orchid — 20%</p>
              <p className="mt-1 text-sm">Lencana tahap produksi dan satu CTA kunci (700).</p>
            </div>
          </div>
          <div className="border-t border-line bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            Aturan keras: teks putih dilarang di atas fill warna dasar 500 (violet-500, steel-500,
            orchid-500). Pakai tinta ink di atas 500; putih hanya di atas 600 ke atas.
          </div>
        </section>

        <SwatchGroup
          title="Keluarga Violet"
          shareLabel="40% merek utama"
          swatches={VIOLET_SWATCHES}
        />
        <SwatchGroup
          title="Keluarga Steel"
          shareLabel="40% permukaan tenang"
          swatches={STEEL_SWATCHES}
        />
        <SwatchGroup title="Keluarga Orchid" shareLabel="20% aksen" swatches={ORCHID_SWATCHES} />

        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
          <div className="border-b border-line bg-steel-100 px-4 py-3">
            <h2 className="text-base font-semibold leading-6 text-ink">
              Tipografi Plus Jakarta Sans dan Angka Tabular
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
            <div className="space-y-3">
              <p className="text-2xl font-semibold leading-8 text-ink">
                Judul Halaman 24/32 Semibold
              </p>
              <p className="text-xl font-semibold leading-7 text-ink">Judul Bagian 20/28</p>
              <p className="text-base font-semibold leading-6 text-ink">
                Judul Kartu 16/24 Semibold
              </p>
              <p className="text-base leading-6 text-ink">
                Teks badan 16/24 untuk formulir, keterangan pesanan, dan catatan produksi agar tidak
                memicu zoom otomatis di iOS.
              </p>
              <p className="text-sm leading-5 text-muted">
                Teks tabel dan keterangan sekunder 14/20 dengan warna muted.
              </p>
              <p className="text-xs leading-4 text-muted">Label pelengkap 12/16 (batas minimum).</p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-4">
              <p className="text-sm font-semibold text-steel-700">
                Contoh Format Angka (tabular-nums)
              </p>
              <dl className="mt-3 space-y-2 tabular-nums text-sm">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <dt className="text-muted">CONTOH Nilai Pesanan</dt>
                  <dd className="font-semibold text-ink">{rupiah(3750000)}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <dt className="text-muted">CONTOH DP 50%</dt>
                  <dd className="font-semibold text-ink">{rupiah(1875000)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">CONTOH Kebutuhan Kain</dt>
                  <dd className="font-semibold text-ink">{meter(14.5)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
          <div className="border-b border-line bg-steel-100 px-4 py-3">
            <h2 className="text-base font-semibold leading-6 text-ink">
              Pasangan Kontras Terverifikasi (WCAG 2.2)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {CONTRAST_SAMPLES.map((pair) => (
              <div
                key={pair.label}
                className={`${pair.boxClass} flex items-center justify-between rounded-[var(--radius-control)] px-4 py-3 text-sm font-semibold`}
              >
                <span>{pair.label}</span>
                <span className="tabular-nums">{pair.ratio}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
