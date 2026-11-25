import { SkeletonCard } from "@/components/ui/skeleton";

export default function AppLoading() {
  return (
    <div className="space-y-4">
      <SkeletonCard rows={2} label="Memuat ringkasan halaman" />
      <SkeletonCard rows={4} label="Memuat konten halaman" />
    </div>
  );
}
