import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plane, ArrowRight, Download, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";

export const Route = createFileRoute("/_authenticated/bookings/$id")({
  component: TicketPage,
});

function TicketPage() {
  const { id } = Route.useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["booking", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*, flight:flights!bookings_flight_id_fkey(*), passengers(*), payments(*)")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  function downloadTicket() {
    if (!data) return;
    const lines = [
      "==============================================",
      "        SKYBOOK E-TICKET",
      "==============================================",
      `Booking Ref: ${data.booking_reference}`,
      `Status: ${data.booking_status.toUpperCase()}`,
      "",
      `Flight: ${data.flight.airline} ${data.flight.flight_number}`,
      `${data.flight.source_code} → ${data.flight.destination_code}`,
      `Departure: ${new Date(data.flight.departure_time).toLocaleString()}`,
      `Arrival:   ${new Date(data.flight.arrival_time).toLocaleString()}`,
      "",
      "PASSENGERS:",
      ...data.passengers.map((p: any, i: number) =>
        `  ${i + 1}. ${p.full_name} (${p.gender}, ${p.age}) · Seat ${p.seat_number || "—"} · ${p.meal_preference || "—"}`,
      ),
      "",
      `Total Paid: ₹${Number(data.total_amount).toLocaleString()}`,
      "==============================================",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ticket-${data.booking_reference}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) return (<><SiteHeader /><div className="p-8 text-center">Loading ticket...</div></>);
  if (error || !data) return (<><SiteHeader /><div className="p-8 text-center text-destructive">Booking not found</div></>);

  const dep = new Date(data.flight.departure_time);
  const arr = new Date(data.flight.arrival_time);

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="rounded-xl bg-gradient-sunset p-6 text-white shadow-lift flex items-center gap-4">
          <CheckCircle2 className="h-10 w-10" />
          <div>
            <h1 className="text-2xl font-bold">Booking confirmed</h1>
            <p className="text-white/80 text-sm">Reference: <span className="font-mono font-semibold">{data.booking_reference}</span></p>
          </div>
        </div>

        {/* Ticket */}
        <div className="mt-6 rounded-2xl bg-card border border-border overflow-hidden shadow-card">
          <div className="p-6 border-b border-dashed border-border">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-lg bg-primary/10 text-primary"><Plane className="h-5 w-5 -rotate-45" /></div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground tracking-wider">Airline</div>
                  <div className="font-bold">{data.flight.airline}</div>
                  <div className="text-xs text-muted-foreground">{data.flight.flight_number}</div>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-3xl font-bold">{dep.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</div>
                  <div className="text-sm font-semibold">{data.flight.source_code}</div>
                  <div className="text-xs text-muted-foreground">{dep.toLocaleDateString()}</div>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground" />
                <div>
                  <div className="text-3xl font-bold">{arr.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</div>
                  <div className="text-sm font-semibold">{data.flight.destination_code}</div>
                  <div className="text-xs text-muted-foreground">{arr.toLocaleDateString()}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6">
            <h3 className="font-semibold mb-3">Passengers</h3>
            <div className="space-y-2">
              {data.passengers.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm">
                  <div>
                    <div className="font-medium">{p.full_name}</div>
                    <div className="text-xs text-muted-foreground">{p.gender} · {p.age} yrs · {p.meal_preference || "no meal"}{p.extra_baggage_kg ? ` · +${p.extra_baggage_kg}kg` : ""}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Seat</div>
                    <div className="font-bold">{p.seat_number || "—"}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 bg-muted/30 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-muted-foreground">Total paid</div>
              <div className="text-xl font-bold text-primary">₹{Number(data.total_amount).toLocaleString()}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={downloadTicket} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground flex items-center gap-2">
                <Download className="h-4 w-4" /> Download ticket
              </button>
              <Link to="/bookings" className="rounded-lg border border-border px-4 py-2 text-sm font-medium">All bookings</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
