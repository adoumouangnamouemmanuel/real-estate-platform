import { NextResponse } from "next/server";

// API cookies belong to the API host. Session restoration and RequireAuth guard
// the client shell; the API enforces every authorization and ownership decision.
export function proxy() {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/listings/:path*",
    "/appointments/:path*",
    "/notifications/:path*",
    "/analytics/:path*",
    "/profile/:path*",
    "/account/:path*",
  ],
};
