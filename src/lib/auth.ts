import { auth, currentUser } from "@clerk/nextjs/server";

function normalizeRole(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim().toLowerCase();
  return v.length > 0 ? v : undefined;
}

// Clerk session claims may or may not include public metadata depending on token config.
// For authorization and filtering, prefer the Clerk user object metadata.
export async function getCurrentUserRole(): Promise<string | undefined> {
  const { sessionClaims } = auth();

  const claimRole =
    (sessionClaims as any)?.publicMetadata?.role ??
    (sessionClaims as any)?.public_metadata?.role ??
    (sessionClaims as any)?.metadata?.role ??
    (sessionClaims as any)?.unsafeMetadata?.role ??
    (sessionClaims as any)?.unsafe_metadata?.role ??
    (sessionClaims as any)?.user?.publicMetadata?.role ??
    (sessionClaims as any)?.user?.public_metadata?.role;

  const normalizedClaimRole = normalizeRole(claimRole);
  if (normalizedClaimRole) return normalizedClaimRole;

  const user = await currentUser();
  const userRole =
    (user?.publicMetadata as any)?.role ??
    (user?.unsafeMetadata as any)?.role;
  return normalizeRole(userRole);
}

