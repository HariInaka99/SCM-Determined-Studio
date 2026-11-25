"use client";

import { useState } from "react";
import { Check, Package, Plus, Printer, ShieldAlert } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Skeleton,
  SkeletonCard,
  Toast,
  ToastProvider,
  useToast,
} from "@/components/ui";

const CONTOH_CATEGORY_OPTIONS = [
  { value: "kaos", label: "CONTOH Kaos Sablon" },
  { value: "korsa", label: "CONTOH Kemeja Korsa" },
  { value: "pdh", label: "CONTOH PDH" },
  { value: "pdl", label: "CONTOH PDL" },
];

function ShowcaseContent() {
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);

  function triggerBusy() {
    setBusyDemo(true);
    setTimeout(() => {
      setBusyDemo(false);
      notify({
        variant: "success",
        title: "Simulasi simpan selesai",
        description: "Tombol menonaktifkan klik ganda selama proses berlangsung.",
      });
    }, 900);
  }

  function submitDialogForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason.trim()) {
      setReasonError("Alasan wajib diisi.");
      return;
    }
    setReasonError(undefined);
    setFormOpen(false);
    setReason("");
    notify({
      variant: "success",
      title: "Alasan dicatat",
      description: "Data simulasi dialog formulir singkat berhasil dikirim.",
    });
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-violet-500 px-4 py-4 text-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink">
              Pratinjau Sementara (P1-03)
            </p>
            <h1 className="text-2xl font-semibold leading-8 text-ink">
              Komponen Dasar Determined Studio
            </h1>
          </div>
          <Badge variant="steel">Dihapus di P1-05</Badge>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        <Card>
          <CardHeader
            title="Button — 5 Varian dan Keadaan"
            description="Tinggi kontrol minimal 48 px di mobile; fokus kontur 2 px violet-700."
          />
          <CardBody className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Simpan Draf</Button>
              <Button variant="accent">Terima Pesanan</Button>
              <Button variant="secondary">Batal</Button>
              <Button variant="danger">Batalkan Pesanan</Button>
              <Button variant="icon" aria-label="Cetak SPK">
                <Printer className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <Button
                variant="primary"
                loading={busyDemo}
                loadingLabel="Menyimpan..."
                onClick={triggerBusy}
              >
                Uji Keadaan Loading
              </Button>
              <Button variant="primary" loading loadingLabel="Memproses...">
                Memproses
              </Button>
              <Button variant="secondary" disabled>
                Nonaktif
              </Button>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Field — Teks, Angka, Tanggal, Pilih, dan Area Teks"
            description="Label selalu tampak, ukuran huruf 16 px, dan pesan galat terhubung lewat aria-describedby."
          />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                label="CONTOH Nama Pelanggan"
                placeholder="Mis. CONTOH Himpunan Mahasiswa SI"
                hint="Gunakan nama komunitas atau instansi pemesan."
                required
              />
              <Field
                type="number"
                label="CONTOH Jumlah Potong"
                placeholder="50"
                defaultValue="45"
                hint="Masukkan jumlah bulat minimal 1 potong."
                min={1}
              />
              <Field
                type="date"
                label="CONTOH Tenggat Pesanan"
                defaultValue="2026-12-10"
                required
              />
              <Field.Select
                label="CONTOH Kategori Produk"
                options={CONTOH_CATEGORY_OPTIONS}
                placeholder="Pilih kategori"
                defaultValue="pdh"
                required
              />
              <Field
                label="CONTOH Isian dengan Galat"
                defaultValue="0"
                error="Jumlah tidak valid. Masukkan angka lebih dari 0."
                required
              />
              <Field label="CONTOH Isian Nonaktif" defaultValue="CONTOH-DS-2611-0001" disabled />
              <Field.Textarea
                label="CONTOH Catatan Produksi"
                placeholder="Tulis detail sablon, bordir, atau ukuran khusus."
                hint="Catatan ini tampil pada SPK digital."
                containerClassName="md:col-span-2"
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Badge — Status dan Penanda" />
          <CardBody className="flex flex-wrap gap-2">
            <Badge variant="steel">Draf</Badge>
            <Badge variant="violet">SPK terbit</Badge>
            <Badge variant="orchid">Pemotongan</Badge>
            <Badge variant="success" icon={<Check className="h-3.5 w-3.5" />}>
              Siap kirim
            </Badge>
            <Badge variant="warning" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
              Menunggu bahan
            </Badge>
            <Badge variant="danger" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
              Ditahan
            </Badge>
            <Badge variant="neutral">Dibatalkan</Badge>
          </CardBody>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card variant="default">
            <CardHeader title="Card Biasa" />
            <CardBody>
              <p className="text-sm text-muted">
                Pita judul memakai steel-100 dengan teks ink untuk keterbacaan konsisten.
              </p>
            </CardBody>
            <CardFooter>
              <Button variant="secondary" size="sm">
                Detail
              </Button>
            </CardFooter>
          </Card>

          <Card variant="warning">
            <CardHeader variant="warning" title="Card Peringatan" />
            <CardBody>
              <p className="text-sm text-muted">
                CONTOH Kain American Drill Hitam mendekati batas minimum stok.
              </p>
            </CardBody>
          </Card>

          <Card variant="danger">
            <CardHeader variant="danger" title="Card Galat" />
            <CardBody>
              <p className="text-sm text-muted">
                Stok bahan kurang. Ganti bahan, ubah tenggat, atau ajukan override pemilik.
              </p>
            </CardBody>
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Dialog dan Toast Interaktif"
            description="Uji navigasi Tab (fokus terkunci di dalam dialog) dan tombol Esc untuk menutup."
          />
          <CardBody className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
                Buka Dialog Konfirmasi
              </Button>
              <Button variant="primary" onClick={() => setFormOpen(true)}>
                Buka Dialog Formulir Singkat
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  notify({
                    variant: "success",
                    title: "Pesanan CONTOH tersimpan",
                    description: "Nomor draf CONTOH-DS-2611-0001 siap diperiksa stoknya.",
                  })
                }
              >
                Tampilkan Toast Berhasil
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  notify({
                    variant: "error",
                    title: "Stok bahan kurang",
                    description: "CONTOH Combed 30s Hitam kurang 4,0 m.",
                  })
                }
              >
                Tampilkan Toast Galat
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 md:grid-cols-2">
              <Toast
                variant="success"
                title="Contoh Toast Berhasil"
                description="Memakai role=status agar dibaca pembaca layar tanpa memutus fokus."
              />
              <Toast
                variant="error"
                title="Contoh Toast Galat"
                description="Memakai role=alert untuk kesalahan yang perlu perhatian segera."
              />
            </div>
          </CardBody>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <SkeletonCard rows={3} label="Memuat daftar pesanan" />
            <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <Skeleton className="h-10 w-10 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          </div>

          <EmptyState
            title="Belum ada pesanan aktif"
            description="Buat pesanan baru dari formulir satu pintu untuk memulai cek stok dan SPK."
            icon={<Package className="h-6 w-6" />}
            action={
              <Button variant="primary">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Buat Pesanan Baru
              </Button>
            }
          />

          <ErrorState
            title="Gagal memuat stok bahan"
            description="Koneksi ke basis data terputus sementara. Periksa jaringan lalu coba lagi."
            onRetry={() =>
              notify({
                variant: "warning",
                title: "Memuat ulang data",
                description: "Simulasi tombol Coba lagi pada ErrorState.",
              })
            }
          />
        </div>
      </main>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Konfirmasi Pembatalan Pesanan"
        description="Tindakan ini hanya simulasi komponen Dialog konfirmasi."
        variant="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Kembali
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmOpen(false);
                notify({
                  variant: "warning",
                  title: "Simulasi konfirmasi dijalankan",
                });
              }}
            >
              Ya, Batalkan
            </Button>
          </>
        }
      >
        <p className="text-sm leading-5 text-ink">
          Pastikan reservasi bahan yang terikat pada CONTOH-DS-2611-0001 sudah diperiksa.
        </p>
      </Dialog>

      <Dialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setReasonError(undefined);
        }}
        title="Ajukan Penahanan Pesanan"
        description="Isi alasan penahanan sementara."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setFormOpen(false);
                setReasonError(undefined);
              }}
            >
              Batal
            </Button>
            <Button variant="primary" type="submit" form="demo-hold-form">
              Simpan Alasan
            </Button>
          </>
        }
      >
        <form id="demo-hold-form" onSubmit={submitDialogForm} noValidate>
          <Field.Textarea
            label="Alasan Penahanan"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (reasonError) setReasonError(undefined);
            }}
            error={reasonError}
            placeholder="Mis. Menunggu konfirmasi ulang ukuran dari pelanggan."
            required
          />
        </form>
      </Dialog>
    </div>
  );
}

export function ComponentShowcase() {
  return (
    <ToastProvider>
      <ShowcaseContent />
    </ToastProvider>
  );
}
