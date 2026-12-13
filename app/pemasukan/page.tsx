import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MagnifyingGlass, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react/dist/ssr";
import { sql, ensureSchema } from "@/lib/db";
import { formatRupiah } from "@/lib/rupiah";
import { addIncome, deleteIncome, isAuthed, updateIncome } from "@/app/actions";
import { Controls, Err } from "@/app/ui";
import { Submit } from "@/app/submit";
import { Breakdown, byAmount, groupSum, namaBulan, tanggal, today } from "@/app/ledger";
import { AnimatedRupiah } from "@/app/number";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pemasukan" };

// Pemasukan tidak terikat proyek. Logika filternya sama dengan halaman proyek
// (bulan, kategori, orang, cari) -- lihat app/projects/[id]/page.tsx.
export default async function Pemasukan({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; bulan?: string; kategori?: string; orang?: string; ubah?: string; cari?: string }>;
}) {
  const { err, bulan, kategori, orang, ubah, cari } = await searchParams;
  await ensureSchema();

  const all = (
    (await sql`select id, to_char(received_on, 'YYYY-MM-DD') as spent_on,
                      category, person, amount::text as amount, note
               from incomes order by received_on desc, id desc`) as {
      id: number;
      spent_on: string;
      category: string;
      person: string;
      amount: string;
      note: string;
    }[]
  ).map((r) => ({ ...r, amount: Number(r.amount), bulan: r.spent_on.slice(0, 7) }));

  const byMonth = groupSum(all, (e) => e.bulan, (e) => e.amount).sort((a, b) => a.label.localeCompare(b.label));
  const allTime = all.reduce((s, e) => s + e.amount, 0);

  const months = byMonth.map((m) => m.label);
  const thisMonth = today().slice(0, 7);
  const asked = /^\d{4}-\d{2}$/.test(bulan ?? "") ? bulan! : null;
  const term = (cari ?? "").trim().toLowerCase();
  const month =
    bulan === "semua" || (term && !bulan)
      ? null
      : asked ?? (months.includes(thisMonth) ? thisMonth : months[months.length - 1] ?? thisMonth);

  const kat = kategori || null;
  const org = orang || null;
  const namaOrang = (p: string) => p || "(tanpa nama)";
  const inMonth = month ? all.filter((e) => e.bulan === month) : all;
  const byCategory = groupSum(inMonth, (e) => e.category, (e) => e.amount).sort(byAmount);
  const byPerson = groupSum(inMonth, (e) => namaOrang(e.person), (e) => e.amount).sort(byAmount);
  const cocok = (e: (typeof all)[number]) =>
    !term || [e.category, e.person, e.note, String(e.amount)].some((f) => f.toLowerCase().includes(term));
  const incomes = inMonth.filter(
    (e) => (!kat || e.category === kat) && (!org || namaOrang(e.person) === org) && cocok(e),
  );

  const shown = inMonth.reduce((s, e) => s + e.amount, 0);
  const authed = await isAuthed();
  const back = "/pemasukan";
  const people = [...new Set(all.map((e) => e.person).filter(Boolean))];
  const categories = [...new Set(["Lainnya", ...all.map((e) => e.category)])];
  const periode = month ? namaBulan(month) : "Semua bulan";

  const q = (over: Record<string, string | null>) => {
    const p = new URLSearchParams();
    Object.entries({ bulan: bulan ?? "", kategori: kategori ?? "", orang: orang ?? "", cari: cari ?? "", ...over }).forEach(
      ([k, v]) => v && p.set(k, v),
    );
    return p.size ? `${back}?${p}` : back;
  };
  const listTotal = incomes.reduce((s, e) => s + e.amount, 0);
  const perHari = incomes.reduce<Record<string, typeof incomes>>((m, e) => ((m[e.spent_on] ??= []).push(e), m), {});

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="link text-sm">
            <ArrowLeft size={14} weight="bold" />
            Semua proyek
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Pemasukan</h1>
        </div>
        <Controls back={back} />
      </header>

      <Err msg={err} />

      <div className="grid gap-6 lg:grid-cols-[300px_1fr] lg:items-start">
        <div className="sidebar space-y-4">
          <section className="card rise p-6">
            <p className="label">Total · {periode}</p>
            <AnimatedRupiah value={shown} className="num mt-1 block text-2xl font-semibold tracking-tight min-[400px]:text-3xl" />
            <p className="muted mt-1 text-sm">
              {incomes.length} catatan · seluruhnya {formatRupiah(allTime)}
            </p>

            {months.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={q({ bulan: "semua" })} scroll={false} className={`chip ${!month ? "chip-on" : ""}`}>
                  Semua
                </Link>
                {months.map((m) => (
                  <Link key={m} href={q({ bulan: m })} scroll={false} className={`chip ${month === m ? "chip-on" : ""}`}>
                    {namaBulan(m, true)}
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Id dan kelas tab harus sama dengan halaman proyek -- globals.css memilihnya. */}
          <div className="breakdown-tabs">
            <input type="radio" name="breakdown" id="tab-kategori" className="sr-only" defaultChecked />
            <input type="radio" name="breakdown" id="tab-orang" className="sr-only" />
            <input type="radio" name="breakdown" id="tab-bulan" className="sr-only" />

            <div className="tab-bar">
              <label htmlFor="tab-kategori" className="chip">Kategori</label>
              <label htmlFor="tab-orang" className="chip">Dari</label>
              <label htmlFor="tab-bulan" className="chip">Bulan</label>
            </div>

            <div className="panel panel-kategori">
              <Breakdown
                title="Per kategori"
                rows={byCategory.map((r) => ({ ...r, on: r.label === kat, href: q({ kategori: r.label === kat ? null : r.label }) }))}
              />
            </div>
            <div className="panel panel-orang">
              <Breakdown
                title="Per sumber"
                rows={byPerson.map((r) => ({ ...r, on: r.label === org, href: q({ orang: r.label === org ? null : r.label }) }))}
              />
            </div>
            <div className="panel panel-bulan">
              <Breakdown
                title="Per bulan"
                rows={byMonth.map((r) => ({
                  ...r,
                  label: namaBulan(r.label, true),
                  on: r.label === month,
                  href: q({ bulan: r.label }),
                }))}
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {authed && (
            <form action={addIncome} className="card grid gap-3 p-5 sm:grid-cols-2">
              <p className="label sm:col-span-2">Pemasukan baru</p>
              <input name="spent_on" type="date" required defaultValue={today()} aria-label="Tanggal" className="field" />
              <input name="amount" required placeholder="Jumlah" aria-label="Jumlah dalam Rupiah" className="field" />
              <input name="category" list="categories" placeholder="Kategori" aria-label="Kategori" className="field" />
              <datalist id="categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <input name="person" list="people" placeholder="Dari" aria-label="Diterima dari" className="field" />
              <datalist id="people">
                {people.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
              <input name="note" placeholder="Keterangan" aria-label="Keterangan" className="field sm:col-span-2" />
              <Submit className="btn justify-self-start sm:col-span-2">
                <Plus size={16} weight="bold" />
                Tambah
              </Submit>
            </form>
          )}

          <section className="card rise overflow-hidden">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--color-line)] px-5 py-4">
              <h2 className="label mr-auto">
                Catatan · {periode} · {incomes.length} entri · <span className="num">{formatRupiah(listTotal)}</span>
              </h2>
              {kat && (
                <Link href={q({ kategori: null })} scroll={false} className="chip chip-on">
                  {kat} <X size={12} weight="bold" />
                </Link>
              )}
              {org && (
                <Link href={q({ orang: null })} scroll={false} className="chip chip-on">
                  {org} <X size={12} weight="bold" />
                </Link>
              )}
              {term && (
                <Link href={q({ cari: null })} scroll={false} className="chip chip-on">
                  “{cari?.trim()}” <X size={12} weight="bold" />
                </Link>
              )}
            </div>
            <form action={back} method="get" role="search" className="flex gap-2 border-b border-[var(--color-line)] px-5 py-3">
              {bulan && <input type="hidden" name="bulan" value={bulan} />}
              {kategori && <input type="hidden" name="kategori" value={kategori} />}
              {orang && <input type="hidden" name="orang" value={orang} />}
              <input
                name="cari"
                type="search"
                defaultValue={cari ?? ""}
                placeholder="Cari pemasukan"
                aria-label="Cari pemasukan"
                className="field"
              />
              <button className="btn shrink-0" aria-label="Cari">
                <MagnifyingGlass size={16} weight="bold" />
                <span className="hidden sm:inline">Cari</span>
              </button>
            </form>
            <div className="divide-y divide-[var(--color-line)]">
              {Object.entries(perHari).map(([hari, rows]) => (
                <div key={hari}>
                  <div className="flex items-baseline justify-between gap-3 bg-[var(--color-track)] px-5 py-1.5 text-xs">
                    <span className="muted">{tanggal(hari)}</span>
                    <span className="num muted">{formatRupiah(rows.reduce((s, e) => s + e.amount, 0))}</span>
                  </div>
                  {rows.map((e) =>
                    authed && ubah === String(e.id) ? (
                      <form key={e.id} action={updateIncome} className="grid gap-3 bg-[var(--color-track)] px-5 py-4 sm:grid-cols-2">
                        <input type="hidden" name="id" value={e.id} />
                        <input name="spent_on" type="date" required defaultValue={e.spent_on} aria-label="Tanggal" className="field" />
                        <input name="amount" required defaultValue={e.amount} aria-label="Jumlah dalam Rupiah" className="field" />
                        <input name="category" list="categories" defaultValue={e.category} placeholder="Kategori" aria-label="Kategori" className="field" />
                        <input name="person" list="people" defaultValue={e.person} placeholder="Dari" aria-label="Diterima dari" className="field" />
                        <input name="note" defaultValue={e.note} placeholder="Keterangan" aria-label="Keterangan" className="field sm:col-span-2" />
                        <div className="flex items-center gap-3 sm:col-span-2">
                          <Submit className="btn">Simpan</Submit>
                          <Link href={q({})} scroll={false} className="link text-sm">
                            Batal
                          </Link>
                        </div>
                      </form>
                    ) : (
                      <div key={e.id} className="row-item flex flex-col gap-1 px-5 py-3 pl-[18px] sm:flex-row sm:items-start sm:gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {e.category}
                            {e.person && <span className="muted font-normal"> · {e.person}</span>}
                          </p>
                          {e.note && <p className="muted mt-0.5 text-sm">{e.note}</p>}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:contents">
                          <span className="num shrink-0 font-medium">{formatRupiah(e.amount)}</span>
                          {authed && (
                            <div className="ml-auto flex items-center gap-3">
                              <Link
                                href={q({ ubah: String(e.id) })}
                                scroll={false}
                                className="link text-sm"
                                aria-label={`Ubah ${e.category} ${e.spent_on}`}
                              >
                                <PencilSimple size={14} weight="bold" />
                                Ubah
                              </Link>
                              <form action={deleteIncome}>
                                <input type="hidden" name="id" value={e.id} />
                                <Submit className="link text-sm" label={`Hapus ${e.category} ${e.spent_on}`}>
                                  <Trash size={14} weight="bold" />
                                  Hapus
                                </Submit>
                              </form>
                            </div>
                          )}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              ))}
              {!incomes.length && (
                <p className="muted p-10 text-center">
                  Tidak ada pemasukan{kat || org || term ? " untuk filter ini" : ""} pada {periode.toLowerCase()}.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
