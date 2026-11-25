import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageBanner } from "@/components/domain/page-banner";

export type PlaceholderPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  roles: string;
  phaseNote: string;
  highlightLabel?: string;
  highlightValue?: string;
  items: Array<{ label: string; value: string }>;
  links?: Array<{ href: string; label: string; accent?: boolean }>;
};

export function PlaceholderPage({
  eyebrow,
  title,
  description,
  roles,
  phaseNote,
  highlightLabel,
  highlightValue,
  items,
  links = [],
}: PlaceholderPageProps) {
  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow={eyebrow}
        title={title}
        description={description}
        highlightLabel={highlightLabel ?? `Akses peran: ${roles}`}
        highlightValue={highlightValue ?? phaseNote}
        action={
          links.length > 0 ? (
            <>
              {links.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    item.accent
                      ? "inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface hover:bg-orchid-800"
                      : "inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-violet-600 px-4 text-sm font-semibold text-surface hover:bg-violet-700"
                  }
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ))}
            </>
          ) : undefined
        }
      />

      <Card>
        <CardHeader
          title="Ringkasan Data Contoh (Kerangka Fase 1)"
          action={<Badge variant="steel">{phaseNote}</Badge>}
        />
        <CardBody>
          <dl className="divide-y divide-line text-sm">
            {items.map((row) => (
              <div
                key={row.label}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <dt className="text-muted">{row.label}</dt>
                <dd className="font-semibold tabular-nums text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}
