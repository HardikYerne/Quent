import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath } from "./lib/public-routes";

/**
 * Fast gate: pages need a session cookie (except public learning pages), otherwise go to /login. The cookie is fully verified
 * by every API route (and the admin page) on the server — this only avoids flashing signed-out pages.
 */
export function proxy(req: NextRequest) {
  const has = req.cookies.has("quant_session");
  const { pathname, search } = req.nextUrl;
  if (pathname === "/login") {
    return has ? NextResponse.redirect(new URL("/", req.url)) : NextResponse.next();
  }
  if (!has && !isPublicPath(pathname)) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // everything except API routes, Next internals and static files
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|txt|xml)$).*)"],
};
