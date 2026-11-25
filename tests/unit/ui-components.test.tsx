import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Skeleton,
  SkeletonCard,
  Toast,
} from "@/components/ui";

describe("components/ui komponen dasar (P1-03)", () => {
  it("merender seluruh varian Button dengan tinggi 48 px dan status loading mencegah klik ganda", () => {
    const primary = renderToStaticMarkup(<Button variant="primary">Simpan</Button>);
    expect(primary).toContain("bg-violet-600");
    expect(primary).toContain("min-h-12");
    expect(primary).toContain('type="button"');

    const accent = renderToStaticMarkup(<Button variant="accent">Terima</Button>);
    expect(accent).toContain("bg-orchid-700");

    const secondary = renderToStaticMarkup(<Button variant="secondary">Batal</Button>);
    expect(secondary).toContain("border-steel-700");
    expect(secondary).toContain("text-steel-700");

    const danger = renderToStaticMarkup(<Button variant="danger">Hapus</Button>);
    expect(danger).toContain("bg-danger-bg");
    expect(danger).toContain("text-danger-fg");

    const iconBtn = renderToStaticMarkup(
      <Button variant="icon" aria-label="Cetak">
        C
      </Button>,
    );
    expect(iconBtn).toContain("min-h-12");
    expect(iconBtn).toContain("min-w-12");

    const loading = renderToStaticMarkup(
      <Button variant="primary" loading loadingLabel="Menyimpan...">
        Simpan
      </Button>,
    );
    expect(loading).toContain("disabled");
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Menyimpan...");
  });

  it("merender Field (teks, angka, tanggal, pilih, area teks) dengan label, aria-describedby, dan galat", () => {
    const textHtml = renderToStaticMarkup(
      <Field
        id="nama"
        label="Nama Pelanggan"
        hint="Wajib diisi"
        error="Nama belum diisi"
        required
      />,
    );
    expect(textHtml).toContain('<label for="nama"');
    expect(textHtml).toContain('aria-invalid="true"');
    expect(textHtml).toContain('aria-describedby="nama-hint nama-error"');
    expect(textHtml).toContain('role="alert"');
    expect(textHtml).toContain("min-h-12");
    expect(textHtml).toContain("text-base");

    const numHtml = renderToStaticMarkup(<Field id="qty" type="number" label="Jumlah" />);
    expect(numHtml).toContain('inputMode="decimal"');
    expect(numHtml).toContain("tabular-nums");

    const dateHtml = renderToStaticMarkup(<Field id="tgl" type="date" label="Tenggat" />);
    expect(dateHtml).toContain('type="date"');

    const selectHtml = renderToStaticMarkup(
      <Field.Select id="kat" label="Kategori" options={[{ value: "pdh", label: "CONTOH PDH" }]} />,
    );
    expect(selectHtml).toContain("<select");
    expect(selectHtml).toContain("CONTOH PDH");

    const areaHtml = renderToStaticMarkup(<Field.Textarea id="catatan" label="Catatan" />);
    expect(areaHtml).toContain("<textarea");
  });

  it("merender Badge, Card, Dialog, Toast, Skeleton, EmptyState, dan ErrorState dengan atribut aksesibilitas", () => {
    const badgeHtml = renderToStaticMarkup(<Badge variant="orchid">Pemotongan</Badge>);
    expect(badgeHtml).toContain("bg-orchid-100");
    expect(badgeHtml).toContain("text-orchid-700");

    const cardHtml = renderToStaticMarkup(
      <Card>
        <CardHeader title="Ringkasan" />
        <CardBody>Isi</CardBody>
      </Card>,
    );
    expect(cardHtml).toContain("bg-steel-100");

    const dialogHtml = renderToStaticMarkup(
      <Dialog open onClose={() => {}} title="Konfirmasi" description="Keterangan">
        Isi dialog
      </Dialog>,
    );
    expect(dialogHtml).toContain('role="dialog"');
    expect(dialogHtml).toContain('aria-modal="true"');
    expect(dialogHtml).toContain('aria-label="Tutup dialog"');

    const closedDialog = renderToStaticMarkup(
      <Dialog open={false} onClose={() => {}} title="Tertutup" />,
    );
    expect(closedDialog).toBe("");

    const toastOk = renderToStaticMarkup(<Toast variant="success" title="Tersimpan" />);
    expect(toastOk).toContain('role="status"');
    const toastErr = renderToStaticMarkup(<Toast variant="error" title="Gagal" />);
    expect(toastErr).toContain('role="alert"');

    const skel = renderToStaticMarkup(<SkeletonCard rows={2} />);
    expect(skel).toContain('role="status"');
    expect(renderToStaticMarkup(<Skeleton className="h-4 w-10" />)).toContain('aria-hidden="true"');

    const empty = renderToStaticMarkup(<EmptyState title="Kosong" description="Belum ada data" />);
    expect(empty).toContain("Kosong");

    const err = renderToStaticMarkup(<ErrorState title="Gagal memuat" onRetry={() => {}} />);
    expect(err).toContain('role="alert"');
    expect(err).toContain("Coba lagi");
  });
});
