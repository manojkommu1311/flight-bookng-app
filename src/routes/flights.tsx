import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useMemo, useState } from "react";
import { Plane, Clock, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";

const searchSchema = z.object({
  from: z.string().default("DEL"),
  to: z.string().default("BOM"),
  date: z.string(),
  passengers: z.coerce.number().default(1),
  tripType: z.enum(["oneway", "round"]).default("oneway"),
  returnDate: z.string().optional(),
});

const flightsQuery = (from: string, to: string, date: string) =>
  queryOptions({
    queryKey: ["flights", from, to, date],
    queryFn: async () => {
      const start = new Date(date + "T00:00:00").toISOString();
      const end = new Date(date + "T23:59:59").toISOString();
      const { data, error } = await supabase
        .from("flights")
        .select("*")
        .eq("source_code", from)
        .eq("destination_code", to)
        .gte("departure_time", start)
        .lte("departure_time", end)
        .order("departure_time");
      if (error) throw error;
      return data ?? [];
    },
  });

export const Route = createFileRoute("/flights")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ from: search.from, to: search.to, date: search.date }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(flightsQuery(deps.from, deps.to, deps.date)),
  component: FlightsPage,
  errorComponent: ({ error }) => <div className="p-8 text-center text-destructive">{error.message}</div>,
  notFoundComponent: () => <div className="p-8 text-center">No flights found</div>,
});

function FlightsPage() {
  const search = Route.useSearch();
  const { data: flights } = useSuspenseQuery(flightsQuery(search.from, search.to, search.date));

  const airlines = useMemo(() => Array.from(new Set(flights.map((f) => f.airline))), [flights]);
  const [selectedAirlines, setSelectedAirlines] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<number>(100000);
  const [maxStops, setMaxStops] = useState<number>(2);
  const [sort, setSort] = useState<"price" | "duration" | "departure">("price");

  const filtered = useMemo(() => {
    let out = flights.filter(
      (f) =>
        (selectedAirlines.length === 0 || selectedAirlines.includes(f.airline)) &&
        Number(f.price) <= maxPrice &&
        f.stops <= maxStops,
    );
    if (sort === "price") out = [...out].sort((a, b) => Number(a.price) - Number(b.price));
    if (sort === "duration") out = [...out].sort((a, b) => a.duration_minutes - b.duration_minutes);
    if (sort === "departure") out = [...out].sort((a, b) => a.departure_time.localeCompare(b.departure_time));
    return out;
  }, [flights, selectedAirlines, maxPrice, maxStops, sort]);

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 rounded-xl bg-gradient-sky p-5 text-white shadow-lift">
          <div className="flex items-center gap-3 text-lg font-semibold">
            <span>{search.from}</span> <ArrowRight className="h-4 w-4" /> <span>{search.to}</span>
            <span className="ml-2 text-sm font-normal text-white/80">{new Date(search.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {search.passengers} passenger{search.passengers > 1 ? "s" : ""}</span>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          {/* Filters */}
          <aside className="space-y-5 rounded-xl border border-border bg-card p-5 h-fit">
            <div>
              <h3 className="font-semibold mb-2">Sort by</h3>
              <select value={sort} onChange={(e) => setSort(e.target.value as any)} className="w-full rounded-lg border border-border bg-background px-3 py-2">
                <option value="price">Price (low to high)</option>
                <option value="duration">Shortest duration</option>
                <option value="departure">Earliest departure</option>
              </select>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Max price: ₹{maxPrice.toLocaleString()}</h3>
              <input type="range" min={1000} max={100000} step={500} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="w-full accent-primary" />
            </div>
            <div>
              <h3 className="font-semibold mb-2">Max stops</h3>
              <div className="flex gap-2">
                {[0, 1, 2].map((s) => (
                  <button key={s} onClick={() => setMaxStops(s)} className={`flex-1 rounded-lg border px-3 py-1.5 text-sm ${maxStops === s ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}>
                    {s === 0 ? "Non-stop" : `≤ ${s}`}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Airlines</h3>
              <div className="space-y-1.5">
                {airlines.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedAirlines.includes(a)}
                      onChange={(e) => setSelectedAirlines(e.target.checked ? [...selectedAirlines, a] : selectedAirlines.filter((x) => x !== a))}
                      className="accent-primary"
                    />
                    {a}
                  </label>
                ))}
              </div>
            </div>
          </aside>

          {/* Results */}
          <div>
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <Plane className="mx-auto h-10 w-10 text-muted-foreground" />
                <h3 className="mt-3 font-semibold">No flights match your filters</h3>
                <p className="text-sm text-muted-foreground mt-1">Try adjusting the price range, airlines, or stops.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-sm text-muted-foreground">{filtered.length} flight{filtered.length > 1 ? "s" : ""} found</div>
                {filtered.map((f) => <FlightCard key={f.id} f={f} passengers={search.passengers} />)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FlightCard({ f, passengers }: { f: any; passengers: number }) {
  const dep = new Date(f.departure_time);
  const arr = new Date(f.arrival_time);
  const fmt = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const h = Math.floor(f.duration_minutes / 60);
  const m = f.duration_minutes % 60;
  return (
    <div className="rounded-xl border border-border bg-card p-5 hover:shadow-lift transition">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-[140px]">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
            <Plane className="h-5 w-5 -rotate-45" />
          </div>
          <div>
            <div className="font-semibold">{f.airline}</div>
            <div className="text-xs text-muted-foreground">{f.flight_number}</div>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-1 justify-center">
          <div className="text-center">
            <div className="text-2xl font-bold">{fmt(dep)}</div>
            <div className="text-xs text-muted-foreground">{f.source_code}</div>
          </div>
          <div className="flex flex-col items-center text-xs text-muted-foreground min-w-[120px]">
            <div className="flex items-center gap-1"><Clock className="h-3 w-3" />{h}h {m}m</div>
            <div className="relative w-full h-px bg-border my-1.5">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary" />
              <div className="absolute right-0 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary" />
            </div>
            <div>{f.stops === 0 ? "Non-stop" : `${f.stops} stop`}</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold">{fmt(arr)}</div>
            <div className="text-xs text-muted-foreground">{f.destination_code}</div>
          </div>
        </div>

        <div className="text-right">
          <div className="text-2xl font-bold text-primary">₹{Number(f.price).toLocaleString()}</div>
          <div className="text-xs text-muted-foreground">per passenger</div>
          <Link
            to="/booking/$flightId"
            params={{ flightId: f.id }}
            search={{ passengers }}
            className="mt-2 inline-block rounded-lg bg-gradient-sunset px-5 py-2 text-sm font-semibold text-white hover:opacity-95"
          >
            Book now
          </Link>
        </div>
      </div>
    </div>
  );
}
