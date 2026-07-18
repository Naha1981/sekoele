import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type AppRole =
  | "platform_admin"
  | "program_manager"
  | "field_officer"
  | "analyst";

export type AuthedContext = {
  userId: string;
  email: string;
  name: string;
  role: AppRole;
  tenantId: string | null; // null only for platform_admin
};

/**
 * Returns the current authenticated user + tenant scope, or redirects to
 * /login. Every server component / route handler that touches tenant data
 * MUST call this and filter every query by ctx.tenantId.
 *
 * Never trust a tenantId passed from the client — always use ctx.tenantId.
 */
export async function requireAuth(): Promise<AuthedContext> {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    redirect("/login");
  }

  const user = session.user as typeof session.user & {
    role?: AppRole;
    tenantId?: string | null;
  };

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role ?? "field_officer",
    tenantId: user.tenantId ?? null,
  };
}

/** Throws (as a redirect) unless the user has one of the allowed roles. */
export async function requireRole(
  allowed: AppRole[]
): Promise<AuthedContext> {
  const ctx = await requireAuth();
  if (!allowed.includes(ctx.role)) {
    redirect("/dashboard?error=forbidden");
  }
  return ctx;
}

/**
 * Platform admins can act across tenants (support/config only).
 * Everyone else MUST have a non-null tenantId, or something is
 * misconfigured — fail closed, not open.
 */
export function requireTenantId(ctx: AuthedContext): string {
  if (ctx.role === "platform_admin") {
    throw new Error(
      "requireTenantId() called for platform_admin — pass an explicit tenantId instead."
    );
  }
  if (!ctx.tenantId) {
    throw new Error(
      `User ${ctx.userId} has role ${ctx.role} but no tenantId assigned.`
    );
  }
  return ctx.tenantId;
}
