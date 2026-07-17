import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Plane, LogOut, User, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const navigate = useNavigate();
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setEmail(s?.user.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.invalidate();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-sunset text-white shadow-lift">
            <Plane className="h-4 w-4 -rotate-45" />
          </span>
          <span>SkyBook</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link to="/" className="rounded-md px-3 py-2 hover:bg-muted">Search</Link>
          {email ? (
            <>
              <Link to="/bookings" className="rounded-md px-3 py-2 hover:bg-muted flex items-center gap-1.5">
                <Ticket className="h-4 w-4" /> My Bookings
              </Link>
              <div className="ml-2 flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs">
                <User className="h-3.5 w-3.5" />
                <span className="max-w-[140px] truncate">{email}</span>
                <button onClick={handleSignOut} className="ml-1 rounded-full p-1 hover:bg-muted" aria-label="Sign out">
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <Link to="/auth" className="ml-2 rounded-full bg-primary px-4 py-2 text-primary-foreground font-medium shadow-card hover:opacity-90">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
