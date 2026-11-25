import type { PackingLine } from "@/lib/domain/size-diff";
import type { OrderStatus } from "@/lib/domain/status";
import type { StockCheckRow } from "@/components/domain/stock-panel";

export type SampleOrder = {
  id: string;
  orderNumber: string;
  customer: string;
  category: string;
  productName: string;
  totalQty: number;
  agreedTotal: number;
  dpAmount: number;
  deadline: string;
  status: OrderStatus;
  materialHold?: { eta: string };
  onHold?: { reason: string };
};

export const SAMPLE_ORDERS: SampleOrder[] = [
  {
    id: "contoh-1",
    orderNumber: "CONTOH-DS-2611-0001",
    customer: "CONTOH Himpunan SI UNIKU",
    category: "PDH",
    productName: "CONTOH PDH American Drill Lengan Panjang",
    totalQty: 45,
    agreedTotal: 4950000,
    dpAmount: 2475000,
    deadline: "2026-12-04",
    status: "cutting",
  },
  {
    id: "contoh-2",
    orderNumber: "CONTOH-DS-2611-0002",
    customer: "CONTOH Komunitas Trail Ciremai",
    category: "Kaos Sablon",
    productName: "CONTOH Kaos Combed 30s Plastisol",
    totalQty: 60,
    agreedTotal: 4200000,
    dpAmount: 2100000,
    deadline: "2026-12-08",
    status: "accepted",
    materialHold: { eta: "30 Nov 2026" },
  },
  {
    id: "contoh-3",
    orderNumber: "CONTOH-DS-2611-0003",
    customer: "CONTOH BEM FKOM",
    category: "Kemeja Korsa",
    productName: "CONTOH Korsa American Drill Navy",
    totalQty: 32,
    agreedTotal: 3840000,
    dpAmount: 1920000,
    deadline: "2026-12-02",
    status: "qc_packing",
  },
  {
    id: "contoh-4",
    orderNumber: "CONTOH-DS-2611-0004",
    customer: "CONTOH Mapala Kuningan",
    category: "PDL",
    productName: "CONTOH PDL Ripstop Lengan Panjang",
    totalQty: 25,
    agreedTotal: 3500000,
    dpAmount: 1750000,
    deadline: "2026-12-12",
    status: "spk_issued",
  },
];

export const SAMPLE_STOCK_ROWS: StockCheckRow[] = [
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
    materialName: "CONTOH Combed 30s Hitam",
    unit: "m",
    needed: 18.5,
    available: 32,
    shortage: 0,
    blocksAcceptance: true,
  },
  {
    materialId: "mat-3",
    materialName: "CONTOH Ripstop Olive",
    unit: "m",
    needed: 12,
    available: 24.5,
    shortage: 0,
    blocksAcceptance: true,
  },
];

export const SAMPLE_PACKING_LINES: PackingLine[] = [
  {
    id: "l1",
    size: "M",
    ordered: 1,
    packed: 1,
    recipientLabel: "CONTOH Andi",
    productName: "CONTOH PDH American Drill",
  },
  {
    id: "l2",
    size: "L",
    ordered: 1,
    packed: 0,
    recipientLabel: "CONTOH Budi",
    productName: "CONTOH PDH American Drill",
  },
  {
    id: "l3",
    size: "KHUSUS",
    ordered: 1,
    packed: 1,
    recipientLabel: "CONTOH Raka",
    sizeNote: "LD 118 cm, panjang lengan 64 cm",
    productName: "CONTOH PDH American Drill",
  },
];

export const SAMPLE_STUDIO_HEADER = {
  studioName: "Determined Studio",
  tagline: "Konveksi Kaos Sablon, Kemeja Korsa, PDH, dan PDL",
  address: "TODO(pemilik): Alamat studio",
  phone: "TODO(pemilik): Nomor telepon studio",
};
