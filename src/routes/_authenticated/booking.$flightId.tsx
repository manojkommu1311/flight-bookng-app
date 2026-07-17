import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { useState } from "react";
import { toast } from "sonner";
import { CreditCard, Plane, ArrowRight, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { createBooking } from "@/lib/booking.functions";

const flightQuery = (id: string) =>
  queryOptions({
    queryKey: ["flight", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("flights").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

export const Route = createFileRoute("/_authenticated/booking/$flightId")({
  validateSearch: z.object({ passengers: z.coerce.number().default(1) }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(flightQuery(params.flightId)),
  component: BookingPage,
  errorComponent: ({ error }) => <div className="p-8 text-center text-destructive">{error.message}</div>,
  notFoundComponent: () => <div className="p-8 text-center">Flight not found</div>,
});

type PassengerForm = {
  full_name: string;
  age: number;
  gender: "male" | "female" | "other";
  passport_number: string;
  seat_number: string;
  meal_preference: string;
  extra_baggage_kg: number;
};

const emptyPax = (): PassengerForm => ({
  full_name: "",
  age: 30,
  gender: "male",
  passport_number: "",
  seat_number: "",
  meal_preference: "veg",
  extra_baggage_kg: 0,
});

const SEATS = ["A", "B", "C", "D", "E", "F"];

function BookingPage() {
  const { flightId } = Route.useParams();
  const { passengers: paxCount } = Route.useSearch();
  const { data: f } = useSuspenseQuery(flightQuery(flightId));
  const navigate = useNavigate();
  const book = useServerFn(createBooking);

  const [paxs, setPaxs] = useState<PassengerForm[]>(Array.from({ length: paxCount }, emptyPax));
  const [method, setMethod] = useState<"card" | "upi" | "netbanking">("card");
  const [loading, setLoading] = useState(false);

  const baggageCost = paxs.reduce((s, p) => s + p.extra_baggage_kg * 500, 0);
  const total = Number(f.price) * paxs.length + baggageCost;

  function update(i: number, patch: Partial<PassengerForm>) {
    setPaxs((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await book({ data: { flight_id: flightId, passengers: paxs, payment_method: method } });
      toast.success("Booking confirmed!");
      navigate({ to: "/bookings/$id", params: { id: res.booking_id } });
    } catch (err: any) {
      toast.error(err.message || "Booking failed");
    } finally {
      setLoading(false);
    }
  }

  const dep = new Date(f.departure_time);
  const arr = new Date(f.arrival_time);
  const fmt = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <form onSubmit={submit} className="mx-auto max-w-5xl px-4 py-8 grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Flight summary */}
          <div className="rounded-xl bg-card border border-border p-5">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary"><Plane className="h-5 w-5 -rotate-45" /></div>
              <div>
                <div className="font-semibold">{f.airline} · {f.flight_number}</div>
                <div className="text-sm text-muted-foreground flex items-center gap-2">
                  <span>{f.source_code} {fmt(dep)}</span> <ArrowRight className="h-3 w-3" /> <span>{f.destination_code} {fmt(arr)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Passengers */}
          {paxs.map((p, i) => (
            <div key={i} className="rounded-xl bg-card border border-border p-5 space-y-4">
              <div className="flex items-center gap-2 font-semibold"><User className="h-4 w-4" /> Passenger {i + 1}</div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Full name">
                  <input required value={p.full_name} onChange={(e) => update(i, { full_name: e.target.value })} className="w-full bg-transparent outline-none" placeholder="As on passport" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Age">
                    <input type="number" required min={0} max={120} value={p.age} onChange={(e) => update(i, { age: Number(e.target.value) })} className="w-full bg-transparent outline-none" />
                  </Field>
                  <Field label="Gender">
                    <select value={p.gender} onChange={(e) => update(i, { gender: e.target.value as any })} className="w-full bg-transparent outline-none">
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                </div>
                <Field label="Passport number (optional)">
                  <input value={p.passport_number} onChange={(e) => update(i, { passport_number: e.target.value })} className="w-full bg-transparent outline-none" />
                </Field>
                <Field label="Meal preference">
                  <select value={p.meal_preference} onChange={(e) => update(i, { meal_preference: e.target.value })} className="w-full bg-transparent outline-none">
                    <option value="veg">Vegetarian</option>
                    <option value="nonveg">Non-vegetarian</option>
                    <option value="vegan">Vegan</option>
                    <option value="none">No meal</option>
                  </select>
                </Field>
              </div>

              <div>
                <div className="text-xs text-muted-foreground mb-2">Seat</div>
                <div className="grid grid-cols-6 gap-1.5 max-w-md">
                  {Array.from({ length: 30 }).map((_, idx) => {
                    const row = Math.floor(idx / 6) + 1;
                    const col = SEATS[idx % 6];
                    const num = `${row}${col}`;
                    const selected = p.seat_number === num;
                    return (
                      <button
                        type="button"
                        key={num}
                        onClick={() => update(i, { seat_number: num })}
                        className={`aspect-square rounded text-xs font-medium border ${selected ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted"}`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs text-muted-foreground mb-2">Extra baggage ({p.extra_baggage_kg}kg · ₹{p.extra_baggage_kg * 500})</div>
                <input type="range" min={0} max={30} step={5} value={p.extra_baggage_kg} onChange={(e) => update(i, { extra_baggage_kg: Number(e.target.value) })} className="w-full accent-primary" />
              </div>
            </div>
          ))}

          {/* Payment */}
          <div className="rounded-xl bg-card border border-border p-5">
            <div className="flex items-center gap-2 font-semibold mb-4"><CreditCard className="h-4 w-4" /> Payment method</div>
            <div className="grid grid-cols-3 gap-2">
              {(["card", "upi", "netbanking"] as const).map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setMethod(m)}
                  className={`rounded-lg border py-3 text-sm font-medium capitalize ${method === m ? "border-primary bg-primary/5 text-primary" : "border-border"}`}
                >
                  {m === "netbanking" ? "Net Banking" : m.toUpperCase()}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Demo mode — payment is simulated. Hook up Stripe to accept real payments.</p>
          </div>
        </div>

        {/* Fare summary */}
        <aside className="md:sticky md:top-20 h-fit rounded-xl bg-card border border-border p-5 space-y-3">
          <h3 className="font-semibold">Fare summary</h3>
          <Row label={`Base fare × ${paxs.length}`} value={`₹${(Number(f.price) * paxs.length).toLocaleString()}`} />
          {baggageCost > 0 && <Row label="Extra baggage" value={`₹${baggageCost.toLocaleString()}`} />}
          <div className="border-t border-border pt-3 flex justify-between font-bold text-lg">
            <span>Total</span><span className="text-primary">₹{total.toLocaleString()}</span>
          </div>
          <button disabled={loading} className="w-full rounded-xl bg-gradient-sunset py-3 font-semibold text-white shadow-lift disabled:opacity-60">
            {loading ? "Processing..." : `Pay ₹${total.toLocaleString()}`}
          </button>
        </aside>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block rounded-lg border border-border bg-background px-3 py-2 focus-within:border-primary">
      <div className="text-xs text-muted-foreground mb-0.5">{label}</div>
      {children}
    </label>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-sm"><span className="text-muted-foreground">{label}</span><span className="font-medium">{value}</span></div>;
}
