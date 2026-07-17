import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plane, ArrowRight, Ticket } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { cancelBooking } from "@/lib/booking.functions";

export const Route = createFileRoute("/_authenticated/bookings/")({
  component: BookingsList,
});

function BookingsList() {
  const qc = useQueryClient();
  const cancel = useServerFn(cancelBooking);

  const { data, isLoading } = useQuery({
    queryKey: ["my-bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, booking_reference, booking_date, total_amount, booking_status, payment_status, passenger_count, flight:flights!bookings_flight_id_fkey(flight_number, airline, source_code, destination_code, departure_time, arrival_time)")
        .order("booking_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancel({ data: { booking_id: id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["my-bookings"] }); toast.success("Booking cancelled. Refund initiated."); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-3xl font-bold mb-6">My Bookings</h1>

        {isLoading ? (
          <div className="text-muted-foreground">Loading...</div>
        ) : !data || data.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <Ticket className="mx-auto h-10 w-10 text-muted-foreground" />
            <h3 className="mt-3 font-semibold">No bookings yet</h3>
            <Link to="/" className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Search flights</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {data.map((b: any) => {
              const dep = new Date(b.flight.departure_time);
              const arr = new Date(b.flight.arrival_time);
              const cancelled = b.booking_status === "cancelled";
              return (
                <div key={b.id} className="rounded-xl border border-border bg-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary"><Plane className="h-5 w-5 -rotate-45" /></div>
                      <div>
                        <div className="font-semibold">{b.flight.airline} · {b.flight.flight_number}</div>
                        <div className="text-sm text-muted-foreground flex items-center gap-2">
                          <span>{b.flight.source_code} {dep.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</span>
                          <ArrowRight className="h-3 w-3" />
                          <span>{b.flight.destination_code} {arr.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</span>
                          <span>·</span>
                          <span>{dep.toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-muted-foreground">Ref</div>
                      <div className="font-mono font-semibold">{b.booking_reference}</div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3 justify-between">
                    <div className="flex items-center gap-2 text-sm">
                      <StatusPill status={b.booking_status} />
                      <span className="text-muted-foreground">·</span>
                      <span className="text-muted-foreground">{b.passenger_count} pax</span>
                      <span className="text-muted-foreground">·</span>
                      <span className="font-semibold">₹{Number(b.total_amount).toLocaleString()}</span>
                    </div>
                    <div className="flex gap-2">
                      <Link to="/bookings/$id" params={{ id: b.id }} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">View ticket</Link>
                      {!cancelled && (
                        <button onClick={() => confirm("Cancel this booking?") && cancelMut.mutate(b.id)} className="rounded-lg border border-destructive/40 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10">
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    confirmed: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-red-100 text-red-800",
    pending: "bg-amber-100 text-amber-800",
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${map[status] || "bg-muted"}`}>{status}</span>;
}
