import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { routeAccessMap } from "./lib/settings";
import { NextResponse } from "next/server";

const matchers = Object.keys(routeAccessMap).map((route) => ({
  matcher: createRouteMatcher([route]),
  allowedRoles: routeAccessMap[route],
}));


export default clerkMiddleware((auth, req) => {
  // if (isProtectedRoute(req)) auth().protect()

  const { userId, sessionClaims } = auth();

  const rawRole =
    (sessionClaims as any)?.publicMetadata?.role ??
    (sessionClaims as any)?.public_metadata?.role ??
    (sessionClaims as any)?.metadata?.role ??
    (sessionClaims as any)?.unsafeMetadata?.role ??
    (sessionClaims as any)?.unsafe_metadata?.role ??
    (sessionClaims as any)?.user?.publicMetadata?.role ??
    (sessionClaims as any)?.user?.public_metadata?.role;

  const role =
    typeof rawRole === "string" && rawRole.trim().length > 0
      ? rawRole.trim().toLowerCase()
      : undefined;

  if (req.nextUrl.pathname === "/" && role) {
    return NextResponse.redirect(new URL(`/${role}`, req.url));
  }

  for (const { matcher, allowedRoles } of matchers) {
    if (matcher(req)) {
      // If the user is not signed in, send them to profile (or sign-in if you prefer).
      if (!userId) return NextResponse.redirect(new URL("/profile", req.url));

      // If signed in but role isn't present in the session token, don't hard-redirect.
      // Role-based filtering is enforced in the server components using Clerk user metadata.
      if (!role) return;

      if (!allowedRoles.includes(role)) {
        return NextResponse.redirect(new URL(`/${role}`, req.url));
      }
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
