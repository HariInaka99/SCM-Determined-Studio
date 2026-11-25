import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileText,
  PauseCircle,
  Scissors,
  Truck,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  ORDER_STATUS_MAP,
  PAYMENT_STATUS_MAP,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/domain/status";

function iconForOrderStatus(status: OrderStatus) {
  switch (status) {
    case "draft":
      return <FileText className="h-3.5 w-3.5" />;
    case "accepted":
    case "dp_received":
    case "spk_issued":
      return <Clock className="h-3.5 w-3.5" />;
    case "cutting":
    case "decorating":
    case "sewing":
    case "qc_packing":
      return <Scissors className="h-3.5 w-3.5" />;
    case "awaiting_final_payment":
      return <Wallet className="h-3.5 w-3.5" />;
    case "ready_to_ship":
    case "shipped":
      return <Truck className="h-3.5 w-3.5" />;
    case "completed":
      return <CheckCircle2 className="h-3.5 w-3.5" />;
    case "cancelled":
      return <Ban className="h-3.5 w-3.5" />;
  }
}

export type StatusBadgeProps =
  | {
      kind?: "order";
      status: OrderStatus;
      className?: string;
    }
  | {
      kind: "payment";
      status: PaymentStatus;
      className?: string;
    }
  | {
      kind: "material_hold";
      eta?: string | null;
      className?: string;
    }
  | {
      kind: "on_hold";
      reason?: string | null;
      className?: string;
    };

export function StatusBadge(props: StatusBadgeProps) {
  if (props.kind === "payment") {
    const item = PAYMENT_STATUS_MAP[props.status];
    const icon =
      props.status === "settled" ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : props.status === "rejected" ? (
        <Ban className="h-3.5 w-3.5" />
      ) : (
        <Clock className="h-3.5 w-3.5" />
      );
    return (
      <Badge variant={item.variant} icon={icon} className={props.className}>
        {item.label}
      </Badge>
    );
  }

  if (props.kind === "material_hold") {
    const suffix = props.eta?.trim() ? ` (ETA ${props.eta.trim()})` : "";
    return (
      <Badge
        variant="warning"
        icon={<AlertTriangle className="h-3.5 w-3.5" />}
        className={props.className}
      >
        {`Menunggu bahan${suffix}`}
      </Badge>
    );
  }

  if (props.kind === "on_hold") {
    const suffix = props.reason?.trim() ? `: ${props.reason.trim()}` : "";
    return (
      <Badge
        variant="danger"
        icon={<PauseCircle className="h-3.5 w-3.5" />}
        className={props.className}
      >
        {`Ditahan${suffix}`}
      </Badge>
    );
  }

  const item = ORDER_STATUS_MAP[props.status];
  return (
    <Badge
      variant={item.variant}
      icon={iconForOrderStatus(props.status)}
      className={props.className}
    >
      {item.label}
    </Badge>
  );
}
