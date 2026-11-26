import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env.public";
import type { Database } from "@/lib/supabase/types";

export const LAST_ACTIVITY_COOKIE = "ds_last_activity";

export function resolveIdleMinutes(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 480;
}

export function isSessionIdleExpired(
  lastActivityRaw: string | undefined,
  nowMs: number,
  idleMinutes: number,
): boolean {
  if (!lastActivityRaw) return false;
  const lastMs = Number.parseInt(lastActivityRaw, 10);
  if (!Number.isFinite(lastMs) || lastMs <= 0) return false;
  return nowMs - lastMs > idleMinutes * 60 * 1000;
}

const PUBLIC_PATHS = new Set(["/masuk", "/lupa-sandi", "/api/health"]);

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname);
}

function copyResponseCookies(source: NextResponse, target: NextResponse): void {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/health") {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({ request });
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          supabaseResponse = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const nowMs = Date.now();
  const idleMinutes = resolveIdleMinutes(process.env.SESSION_IDLE_MINUTES);

  if (user) {
    const lastActivity = request.cookies.get(LAST_ACTIVITY_COOKIE)?.value;
    if (isSessionIdleExpired(lastActivity, nowMs, idleMinutes)) {
      await supabase.auth.signOut();
      const expiredUrl = request.nextUrl.clone();
      expiredUrl.pathname = "/masuk";
      expiredUrl.search = "?alasan=sesi_berakhir";
      const redirectResp = NextResponse.redirect(expiredUrl);
      copyResponseCookies(supabaseResponse, redirectResp);
      redirectResp.cookies.delete(LAST_ACTIVITY_COOKIE);
      return redirectResp;
    }

    supabaseResponse.cookies.set(LAST_ACTIVITY_COOKIE, String(nowMs), {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
    });

    const mustChangePassword = user.user_metadata?.must_change_password === true;
    if (mustChangePassword && pathname !== "/atur-sandi") {
      const changeUrl = request.nextUrl.clone();
      changeUrl.pathname = "/atur-sandi";
      changeUrl.search = "";
      const redirectResp = NextResponse.redirect(changeUrl);
      copyResponseCookies(supabaseResponse, redirectResp);
      return redirectResp;
    }

    if (!mustChangePassword && pathname === "/masuk") {
      if (request.nextUrl.searchParams.get("alasan") === "nonaktif") {
        await supabase.auth.signOut();
        supabaseResponse.cookies.delete(LAST_ACTIVITY_COOKIE);
        return supabaseResponse;
      }
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.search = "";
      const redirectResp = NextResponse.redirect(homeUrl);
      copyResponseCookies(supabaseResponse, redirectResp);
      return redirectResp;
    }

    return supabaseResponse;
  }

  if (isPublicPath(pathname)) {
    return supabaseResponse;
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN", message: "Anda tidak memiliki izin untuk tindakan ini." },
      { status: 401 },
    );
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/masuk";
  loginUrl.search = pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
  const redirectResp = NextResponse.redirect(loginUrl);
  copyResponseCookies(supabaseResponse, redirectResp);
  return redirectResp;
}
