import { notFound } from "next/navigation";
import { ComponentShowcase } from "@/app/dev/komponen/showcase";

export default function DevKomponenPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <ComponentShowcase />;
}
