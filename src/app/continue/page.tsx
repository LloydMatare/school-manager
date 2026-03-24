import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

export default function ContinuePage() {
  const { sessionClaims } = auth();
  const role = (sessionClaims?.publicMetadata as { role?: string })?.role;

  if (role) {
    redirect(`/${role}`);
  }

  redirect("/profile");
}
