import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublishableKey, getSupabaseUrl } from "@/lib/env";

/** Seiten, die ohne Login erreichbar sind. */
const PUBLIC_PATHS = ["/login", "/registrieren", "/passwort-vergessen", "/auth", "/impressum", "/datenschutz", "/app-installieren"];
/** Seiten, die eingeloggte Nutzer nicht sehen müssen. */
const GUEST_ONLY = ["/login", "/registrieren", "/passwort-vergessen"];

function matches(path: string, list: string[]) {
  return list.some((p) => path === p || path.startsWith(`${p}/`));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(getSupabaseUrl(), getPublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Wichtig: Zwischen Client-Erstellung und getClaims() keinen weiteren Code ausführen.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  const redirectTo = (target: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = "";
    for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!isLoggedIn && !matches(path, PUBLIC_PATHS)) {
    return redirectTo("/login", path !== "/" ? { next: path } : undefined);
  }
  if (isLoggedIn && matches(path, GUEST_ONLY)) {
    // Das Token allein reicht hier nicht: Ist das Konto gelöscht, gäbe es sonst eine Schleife
    // (Seite schickt zum Login, Login zurück zur Seite). Daher beim Server nachfragen und ggf. abmelden.
    const { data: verified } = await supabase.auth.getUser();
    if (verified.user) return redirectTo("/");
    await supabase.auth.signOut({ scope: "local" });
  }

  return response;
}
