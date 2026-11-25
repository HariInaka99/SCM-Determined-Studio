"use client";

import { useState } from "react";
import { Check, Layers, Package, Plus, Printer, Scissors, ShieldAlert, Wallet } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  DataTable,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Skeleton,
  SkeletonCard,
  Toast,
  ToastProvider,
  useToast,
  type DataTableColumn,
} from "@/components/ui";
import {
  NumberStepper,
  SizeMatrix,
  StatCard,
  StatusBadge,
  StockPanel,
  type StockCheckRow,
} from "@/components/domain";
import type { PackingLine } from "@/lib/domain/size-diff";
import type { OrderStatus } from "@/lib/domain/status";
import { rupiah } from "@/lib/format";

const CONTOH_CATEGORY_OPTIONS = [
  { value: "kaos", label: "CONTOH Kaos Sablon" },
  { value: "korsa", label: "CONTOH Kemeja Korsa" },
  { value: "pdh", label: "CONTOH PDH" },
  { value: "pdl", label: "CONTOH PDL" },
];

type ContohOrderRow = {
  id: string;
  orderNumber: string;
  customer: string;
  qty: number;
  status: OrderStatus;
  deadline: string;
};

const CONTOH_TABLE_ROWS: ContohOrderRow[] = [
  {
    id: "1",
    orderNumber: "CONTOH-DS-2611-0001",
    customer: "CONTOH Himpunan SI UNIKU",
    qty: 45,
    status: "cutting",
    deadline: "2026-12-05",
  },
  {
    id: "2",
    orderNumber: "CONTOH-DS-2611-0002",
    customer: "CONTOH Komunitas Trail",
    qty: 30,
    status: "accepted",
    deadline: "2026-12-09",
  },
  {
    id: "3",
    orderNumber: "CONTOH-DS-2611-0003",
    customer: "CONTOH BEM FKOM",
    qty: 60,
    status: "ready_to_ship",
    deadline: "2026-12-02",
  },
];

const CONTOH_BULK_PACKING: PackingLine[] = [
  { id: "m", size: "M", ordered: 10, packed: 10, productName: "CONTOH Kaos Combed 30s" },
  { id: "l", size: "L", ordered: 10, packed: 8, productName: "CONTOH Kaos Combed 30s" },
  { id: "xl", size: "XL", ordered: 0, packed: 2, productName: "CONTOH Kaos Combed 30s" },
];

const CONTOH_PERSONAL_PACKING: PackingLine[] = [
  {
    id: "p1",
    size: "M",
    ordered: 1,
    packed: 0,
    recipientLabel: "CONTOH Budi",
    productName: "CONTOH PDH American Drill",
  },
  {
    id: "p2",
    size: "L",
    ordered: 1,
    packed: 2,
    recipientLabel: "CONTOH Sari",
    productName: "CONTOH PDH American Drill",
  },
  {
    id: "p3",
    size: "KHUSUS",
    ordered: 1,
    packed: 1,
    recipientLabel: "CONTOH Raka",
    sizeNote: "LD 118 cm, panjang lengan 64 cm",
    productName: "CONTOH PDL Ripstop",
  },
];

const CONTOH_STOCK_ROWS: StockCheckRow[] = [
  {
    materialId: "mat-1",
    materialName: "CONTOH American Drill Navy",
    unit: "m",
    needed: 14,
    available: 10,
    shortage: 4,
    blocksAcceptance: true,
  },
  {
    materialId: "mat-2",
    materialName: "CONTOH Kancing PDH 15mm",
    unit: "pcs",
    needed: 210,
    available: 500,
    shortage: 0,
    blocksAcceptance: true,
  },
];

function ShowcaseContent() {
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [stepperQty, setStepperQty] = useState(12);

  const tableColumns: DataTableColumn<ContohOrderRow>[] = [
    {
      id: "orderNumber",
      header: "Nomor Pesanan",
      priority: "primary",
      sortable: true,
      sortValue: (row) => row.orderNumber,
      cell: (row) => <span className="font-semibold tabular-nums">{row.orderNumber}</span>,
    },
    {
      id: "customer",
      header: "Pelanggan",
      priority: "secondary",
      sortable: true,
      sortValue: (row) => row.customer,
      cell: (row) => row.customer,
    },
    {
      id: "qty",
      header: "Jumlah",
      priority: "secondary",
      align: "right",
      sortable: true,
      sortValue: (row) => row.qty,
      cellClassName: "tabular-nums",
      cell: (row) => `${row.qty} potong`,
    },
    {
      id: "status",
      header: "Status",
      priority: "secondary",
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      id: "deadline",
      header: "Tenggat",
      priority: "tertiary",
      sortable: true,
      sortValue: (row) => row.deadline,
      cellClassName: "tabular-nums",
      cell: (row) => row.deadline,
    },
  ];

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

        <section className="space-y-6 border-t border-line pt-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-steel-700">
              Komponen Data (P1-04)
            </p>
            <h2 className="mt-1 text-xl font-semibold leading-7 text-ink">
              DataTable, StatusBadge, NumberStepper, StatCard, SizeMatrix, StockPanel
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              tone="violet"
              label="CONTOH Pesanan Aktif"
              value="7"
              caption="2 mendekati tenggat"
              icon={<Layers className="h-5 w-5" />}
            />
            <StatCard
              tone="steel"
              label="CONTOH Volume Bulan Ini"
              value="240 potong"
              caption="Kaos, korsa, PDH, PDL"
              icon={<Scissors className="h-5 w-5" />}
            />
            <StatCard
              tone="orchid"
              label="CONTOH Tahap Produksi"
              value="3"
              caption="1 potong, 2 jahit"
              icon={<Package className="h-5 w-5" />}
            />
            <StatCard
              tone="success"
              label="CONTOH DP Settled"
              value={rupiah(6250000)}
              caption="Tervalidasi mutasi"
              icon={<Wallet className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader title="StatusBadge — Peta Status §7.10" />
            <CardBody className="flex flex-wrap gap-2">
              <StatusBadge status="draft" />
              <StatusBadge status="accepted" />
              <StatusBadge status="dp_received" />
              <StatusBadge status="spk_issued" />
              <StatusBadge status="cutting" />
              <StatusBadge status="decorating" />
              <StatusBadge status="sewing" />
              <StatusBadge status="qc_packing" />
              <StatusBadge status="awaiting_final_payment" />
              <StatusBadge status="ready_to_ship" />
              <StatusBadge status="shipped" />
              <StatusBadge status="completed" />
              <StatusBadge status="cancelled" />
              <StatusBadge kind="material_hold" eta="30 Nov 2026" />
              <StatusBadge kind="on_hold" reason="Revisi ukuran" />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="NumberStepper — Lantai Produksi (48 px)"
              description="Tombol − dan + minimal 48 × 48 px untuk smartphone produksi."
            />
            <CardBody className="flex flex-wrap items-start gap-6">
              <NumberStepper
                label="CONTOH Terkemas Ukuran L"
                value={stepperQty}
                onChange={setStepperQty}
                min={0}
                max={200}
                unit="potong"
              />
              <NumberStepper
                label="CONTOH Ukuran M (Galat)"
                value={0}
                onChange={() => {}}
                error="Jumlah terkemas belum sesuai pesanan."
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="DataTable Responsif"
              description="Tampil sebagai tabel di desktop dan berubah menjadi kartu di mobile (< 768 px)."
            />
            <CardBody>
              <DataTable
                rows={CONTOH_TABLE_ROWS}
                columns={tableColumns}
                getRowKey={(row) => row.id}
                caption="CONTOH Daftar Pesanan"
                searchable
                searchPlaceholder="Cari nomor atau pelanggan..."
                filterPredicate={(row, q) =>
                  row.orderNumber.toLowerCase().includes(q) ||
                  row.customer.toLowerCase().includes(q)
                }
              />
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <SizeMatrix
              title="SizeMatrix — Kaos Massal (Selisih L & XL)"
              lines={CONTOH_BULK_PACKING}
            />
            <SizeMatrix
              title="SizeMatrix — PDH / PDL Personal + Ukuran KHUSUS"
              lines={CONTOH_PERSONAL_PACKING}
            />
          </div>

          <StockPanel
            title="StockPanel — Kekurangan Kain 4,0 m"
            rows={CONTOH_STOCK_ROWS}
            onRefresh={() =>
              notify({
                variant: "success",
                title: "Stok diperbarui",
                description: "Simulasi pembaruan cek stok langsung.",
              })
            }
            actions={
              <>
                <Button variant="secondary" size="sm">
                  Ganti Bahan
                </Button>
                <Button variant="secondary" size="sm">
                  Ubah Tenggat
                </Button>
                <Button variant="accent" size="sm">
                  Ajukan Override
                </Button>
              </>
            }
          />
        </section>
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
