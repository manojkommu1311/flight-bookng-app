import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const passengerSchema = z.object({
  full_name: z.string().trim().min(1).max(100),
  age: z.number().int().min(0).max(120),
  gender: z.enum(["male", "female", "other"]),
  passport_number: z.string().trim().max(30).optional().or(z.literal("")),
  seat_number: z.string().trim().max(6).optional().or(z.literal("")),
  meal_preference: z.string().trim().max(30).optional().or(z.literal("")),
  extra_baggage_kg: z.number().int().min(0).max(50).default(0),
});

const bookInput = z.object({
  flight_id: z.string().uuid(),
  passengers: z.array(passengerSchema).min(1).max(9),
  payment_method: z.enum(["card", "upi", "netbanking"]),
});

function refCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "SB";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export const createBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => bookInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: flight, error: fErr } = await supabase
      .from("flights")
      .select("id, price, seats_available")
      .eq("id", data.flight_id)
      .maybeSingle();
    if (fErr || !flight) throw new Error("Flight not found");
    if (flight.seats_available < data.passengers.length) throw new Error("Not enough seats available");

    const baggageCost = data.passengers.reduce((s, p) => s + p.extra_baggage_kg * 500, 0);
    const total = Number(flight.price) * data.passengers.length + baggageCost;

    const { data: booking, error: bErr } = await supabase
      .from("bookings")
      .insert({
        booking_reference: refCode(),
        user_id: userId,
        flight_id: data.flight_id,
        passenger_count: data.passengers.length,
        total_amount: total,
        booking_status: "confirmed",
        payment_status: "paid",
      })
      .select()
      .single();
    if (bErr || !booking) throw new Error(bErr?.message || "Failed to create booking");

    const { error: pErr } = await supabase.from("passengers").insert(
      data.passengers.map((p) => ({
        booking_id: booking.id,
        full_name: p.full_name,
        age: p.age,
        gender: p.gender,
        passport_number: p.passport_number || null,
        seat_number: p.seat_number || null,
        meal_preference: p.meal_preference || null,
        extra_baggage_kg: p.extra_baggage_kg,
      })),
    );
    if (pErr) throw new Error(pErr.message);

    await supabase.from("payments").insert({
      booking_id: booking.id,
      payment_method: data.payment_method,
      transaction_id: "TXN" + Date.now().toString(36).toUpperCase(),
      amount: total,
      status: "paid",
    });

    // Decrement seats
    await supabase
      .from("flights")
      .update({ seats_available: flight.seats_available - data.passengers.length })
      .eq("id", data.flight_id);

    return { booking_id: booking.id, reference: booking.booking_reference, total };
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ booking_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: b } = await supabase
      .from("bookings")
      .select("id, flight_id, passenger_count, booking_status")
      .eq("id", data.booking_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!b) throw new Error("Booking not found");
    if (b.booking_status === "cancelled") throw new Error("Already cancelled");

    const { error } = await supabase
      .from("bookings")
      .update({ booking_status: "cancelled", payment_status: "refunded" })
      .eq("id", data.booking_id);
    if (error) throw new Error(error.message);

    // Return seats
    const { data: f } = await supabase.from("flights").select("seats_available").eq("id", b.flight_id).maybeSingle();
    if (f) {
      await supabase.from("flights").update({ seats_available: f.seats_available + b.passenger_count }).eq("id", b.flight_id);
    }
    return { ok: true };
  });
