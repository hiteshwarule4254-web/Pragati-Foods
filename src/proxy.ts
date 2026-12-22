import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getPublicSupabaseKey,
  isDemoModeActive,
  isSupabaseConfigured,
} from "@/lib/data/supabase";
import { DEMO_ADMIN_COOKIE } from "@/lib/security/admin-auth";

type PortalSurface = "customer" | "admin" | "delivery" | "combined";

function resolvePortalSurface(request: NextRequest): PortalSurface {
  const headerSurface = request.headers.get("x-virat-portal-surface");
  if (headerSurface === "customer" || headerSurface === "admin" || headerSurface === "delivery") {
    return headerSurface;
  }

  const host = (request.headers.get("host") || "").toLowerCase();
  if (host.startsWith("admin.") || host.endsWith(":3001")) return "admin";
  if (host.startsWith("delivery.") || host.endsWith(":3002")) return "delivery";
  if (
    host === "virataata.in" ||
    host === "www.virataata.in" ||
    host.endsWith(":3000")
  ) {
    return "customer";
  }

  return "combined";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const surface = resolvePortalSurface(request);

  // Skip Next internal assets and static images
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/illustrations/") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml"
  ) {
    return NextResponse.next({ request });
  }

  // 1. Customer surface strict isolation: hide admin & delivery worker portals completely
  if (surface === "customer") {
    if (pathname.startsWith("/admin") || pathname.startsWith("/delivery-staff")) {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  // 2. Delivery Worker surface strict isolation: root opens worker portal, block admin pages
  if (surface === "delivery") {
    if (pathname === "/") {
      const target = request.nextUrl.clone();
      target.pathname = "/delivery-staff";
      return NextResponse.rewrite(target);
    }
    if (pathname.startsWith("/admin")) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  // 3. Admin Panel surface: root opens admin dashboard (which redirects to login if unauthenticated)
  if (surface === "admin") {
    if (pathname === "/") {
      const target = request.nextUrl.clone();
      target.pathname = "/admin";
      return NextResponse.rewrite(target);
    }
    if (pathname.startsWith("/delivery-staff")) {
      const target = request.nextUrl.clone();
      target.pathname = "/admin";
      return NextResponse.redirect(target);
    }
  }

  const effectivePath =
    surface === "admin" && pathname === "/" ? "/admin" : pathname;

  const isAdminLogin = effectivePath === "/admin/login";
  const isAdminAuthApi =
    effectivePath.startsWith("/api/admin/demo-login") ||
    effectivePath.startsWith("/api/admin/login-attempt") ||
    effectivePath.startsWith("/api/admin/auth/recovery");
  const isAdminRoute = effectivePath.startsWith("/admin") && !isAdminLogin;
  const isAdminApi = effectivePath.startsWith("/api/admin") && !isAdminAuthApi;

  const response = NextResponse.next({ request });

  if (!isAdminRoute && !isAdminApi) {
    return response;
  }

  if (isSupabaseConfigured()) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      getPublicSupabaseKey(),
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              request.cookies.set(name, value);
              response.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      if (isAdminApi) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("redirect", effectivePath);
      return NextResponse.redirect(loginUrl);
    }

    return response;
  }

  // Demo mode admin gate (only when Supabase is unconfigured)
  if (isDemoModeActive()) {
    const hasCookie = Boolean(request.cookies.get(DEMO_ADMIN_COOKIE)?.value);
    if (!hasCookie) {
      if (isAdminApi) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("redirect", effectivePath);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  if (isAdminApi) {
    return NextResponse.json(
      { error: "Admin authentication not configured" },
      { status: 403 }
    );
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
