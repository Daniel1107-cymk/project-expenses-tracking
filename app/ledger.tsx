import Link from "next/link";
import { formatRupiah } from "@/lib/rupiah";

// Dipakai bersama halaman proyek (pengeluaran) dan /pemasukan.

export type Row = { label: string; total: number; href?: string; on?: boolean };

// ponytail: lebar batang dari baris terbesar, tanpa pustaka grafik.
// Barisnya sekaligus jadi tautan filter -- tidak perlu kotak filter terpisah.
// scroll={false}: menyaring bukan pindah halaman, jadi posisi gulir dipertahankan.
// Tanpa itu router Next melompat ke atas tiap kali filternya diklik.
export function Breakdown({ title, rows }: { title: string; rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <section className="card p-5">
      <h2 className="label">{title}</h2>
      <div className="mt-3 space-y-1">
        {rows.map((r) => (
          <Link key={r.label} href={r.href ?? "#"} scroll={false} className={`row ${r.on ? "row-on" : ""}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate">{r.label}</span>
              <span className="num shrink-0">{formatRupiah(r.total)}</span>
            </div>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--color-track)]">
              <span
                className="block h-full rounded-full bg-[var(--color-accent)]"
                style={{ width: `${(r.total / max) * 100}%` }}
              />
            </span>
          </Link>
        ))}
        {!rows.length && <p className="muted text-sm">Belum ada data.</p>}
      </div>
    </section>
  );
}

// ponytail: server berjalan UTC di Vercel, penggunanya tidak. sv-SE = YYYY-MM-DD.
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
export const namaBulan = (m: string, short = false) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString("id-ID", { month: short ? "short" : "long", year: "numeric" });
export const tanggal = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

export const groupSum = <T,>(items: T[], key: (t: T) => string, amount: (t: T) => number) => {
  const m = new Map<string, number>();
  for (const it of items) m.set(key(it), (m.get(key(it)) ?? 0) + amount(it));
  return [...m].map(([label, total]) => ({ label, total }));
};
export const byAmount = (a: Row, b: Row) => b.total - a.total;
