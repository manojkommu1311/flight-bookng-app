import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRightLeft, Calendar, MapPin, Search, Users, Plane } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";

const airportsQuery = queryOptions({
  queryKey: ["airports"],
  queryFn: async () => {
    const { data, error } = await supabase.from("airports").select("code, city, name, country").order("city");
    if (error) throw error;
    return data ?? [];
  },
});

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(airportsQuery),
  component: Home,
  errorComponent: ({ error }) => <div className="p-8 text-center text-destructive">{error.message}</div>,
  notFoundComponent: () => <div className="p-8 text-center">Not found</div>,
});

function Home() {
  const { data: airports } = useSuspenseQuery(airportsQuery);
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState("DEL");
  const [to, setTo] = useState("BOM");
  const [date, setDate] = useState(today);
  const [passengers, setPassengers] = useState(1);
  const [tripType, setTripType] = useState<"oneway" | "round">("oneway");
  const [returnDate, setReturnDate] = useState("");

  function swap() { setFrom(to); setTo(from); }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    navigate({
      to: "/flights",
      search: { from, to, date, passengers, tripType, ...(tripType === "round" ? { returnDate } : {}) },
    });
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-sky text-white">
        <div className="absolute inset-0 opacity-10">
          <Plane className="absolute -right-10 top-10 h-96 w-96 -rotate-12" />
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-16 pb-32 relative">
          <h1 className="text-4xl md:text-6xl font-bold max-w-3xl leading-tight">
            Fly anywhere, <span className="text-accent">effortlessly</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            Search hundreds of airlines. Book in seconds. Get instant e-tickets.
          </p>
        </div>
      </section>

      {/* Search card */}
      <section className="mx-auto max-w-6xl px-4 -mt-24 relative z-10">
        <form onSubmit={submit} className="rounded-2xl bg-card p-6 shadow-lift border border-border">
          <div className="flex gap-2 mb-5">
            {(["oneway", "round"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTripType(t)}
                className={`px-4 py-1.5 text-sm rounded-full border transition ${
                  tripType === t ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted"
                }`}
              >
                {t === "oneway" ? "One way" : "Round trip"}
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_1fr_1fr_auto] items-end">
            <Field label="From" icon={<MapPin className="h-4 w-4" />}>
              <select value={from} onChange={(e) => setFrom(e.target.value)} className="w-full bg-transparent outline-none font-semibold">
                {airports.map((a) => (
                  <option key={a.code} value={a.code}>{a.city} ({a.code})</option>
                ))}
              </select>
            </Field>

            <button type="button" onClick={swap} className="mb-1 grid h-10 w-10 place-items-center rounded-full border border-border bg-background hover:bg-muted" aria-label="Swap">
              <ArrowRightLeft className="h-4 w-4" />
            </button>

            <Field label="To" icon={<MapPin className="h-4 w-4" />}>
              <select value={to} onChange={(e) => setTo(e.target.value)} className="w-full bg-transparent outline-none font-semibold">
                {airports.map((a) => (
                  <option key={a.code} value={a.code}>{a.city} ({a.code})</option>
                ))}
              </select>
            </Field>

            <Field label="Departure" icon={<Calendar className="h-4 w-4" />}>
              <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent outline-none font-semibold" />
            </Field>

            {tripType === "round" ? (
              <Field label="Return" icon={<Calendar className="h-4 w-4" />}>
                <input type="date" value={returnDate} min={date} onChange={(e) => setReturnDate(e.target.value)} className="w-full bg-transparent outline-none font-semibold" required />
              </Field>
            ) : (
              <Field label="Passengers" icon={<Users className="h-4 w-4" />}>
                <input type="number" min={1} max={9} value={passengers} onChange={(e) => setPassengers(parseInt(e.target.value))} className="w-full bg-transparent outline-none font-semibold" />
              </Field>
            )}

            <button type="submit" className="h-[62px] rounded-xl bg-gradient-sunset px-6 font-semibold text-white shadow-lift hover:opacity-95 flex items-center gap-2 justify-center">
              <Search className="h-4 w-4" /> Search
            </button>
          </div>

          {tripType === "round" && (
            <div className="mt-3">
              <Field label="Passengers" icon={<Users className="h-4 w-4" />}>
                <input type="number" min={1} max={9} value={passengers} onChange={(e) => setPassengers(parseInt(e.target.value))} className="w-full bg-transparent outline-none font-semibold" />
              </Field>
            </div>
          )}
        </form>
      </section>

      {/* Popular destinations */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold mb-6">Popular destinations</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { c: "Dubai", code: "DXB", price: "₹18,500" },
            { c: "Singapore", code: "SIN", price: "₹26,000" },
            { c: "London", code: "LHR", price: "₹54,000" },
          ].map((d) => (
            <button
              key={d.code}
              onClick={() => { setTo(d.code); setFrom("DEL"); }}
              className="text-left rounded-xl border border-border bg-card p-5 hover:shadow-lift transition"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">Delhi →</div>
                  <div className="text-xl font-bold">{d.c}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">from</div>
                  <div className="text-lg font-semibold text-primary">{d.price}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block rounded-xl border border-border bg-background px-4 py-2.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-0.5">
        {icon} {label}
      </div>
      {children}
    </label>
  );
}
