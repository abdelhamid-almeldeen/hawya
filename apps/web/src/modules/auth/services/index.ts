import { createHash } from "node:crypto";
import { z } from "zod";
import type { AuthPort, AuthResult, SessionUser } from "@/server/application/ports";

export type { AuthPort, AuthResult, SessionUser };

export const DEV_SESSION_COOKIE = "hawya_dev_session";

const DevSessionCookieSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  fullName: z.string().nullable().optional(),
});

export class AuthNotConfiguredError extends Error {
  constructor() {
    super("Auth is not configured");
    this.name = "AuthNotConfiguredError";
  }
}

function deterministicUuidFromEmail(email: string): string {
  const bytes = Buffer.from(
    createHash("sha256").update(`hawya-dev:${email.trim().toLowerCase()}`).digest().subarray(0, 16),
  );
  // Set RFC 4122 version 4 & variant bits so z.uuid() always accepts it.
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

async function readDevSessionCookie(): Promise<SessionUser | null> {
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    const raw = store.get(DEV_SESSION_COOKIE)?.value;
    if (!raw) return null;
    const parsed = DevSessionCookieSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      return {
        id: parsed.data.id,
        email: parsed.data.email,
        fullName: parsed.data.fullName ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeDevSessionCookie(user: SessionUser | null): Promise<void> {
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    if (!user) {
      store.delete(DEV_SESSION_COOKIE);
      return;
    }
    store.set(DEV_SESSION_COOKIE, JSON.stringify(user), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch {
    // Outside a Next.js request context (e.g. unit tests), fall back to instance state.
  }
}

/**
 * Local development / test auth adapter used when Supabase is not configured.
 * Persists session state in an HTTP-only cookie during Next.js requests and
 * refuses to run in production.
 */
export class StubAuthService implements AuthPort {
  private current: SessionUser | null = null;

  private assertNonProduction(): void {
    if (process.env.NODE_ENV === "production") {
      throw new AuthNotConfiguredError();
    }
  }

  async getSession(): Promise<SessionUser | null> {
    this.assertNonProduction();
    const cookieUser = await readDevSessionCookie();
    if (cookieUser) return cookieUser;
    return this.current;
  }

  async signIn(input: { email: string; password: string }): Promise<AuthResult> {
    this.assertNonProduction();
    void input.password;
    const user: SessionUser = {
      id: deterministicUuidFromEmail(input.email),
      email: input.email.trim().toLowerCase(),
      fullName: input.email.split("@")[0] ?? "Dev User",
    };
    this.current = user;
    await writeDevSessionCookie(user);
    return { user, error: null };
  }

  async signUp(input: { email: string; password: string; fullName: string }): Promise<AuthResult> {
    this.assertNonProduction();
    void input.password;
    const user: SessionUser = {
      id: deterministicUuidFromEmail(input.email),
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
    };
    this.current = user;
    await writeDevSessionCookie(user);
    return { user, error: null };
  }

  async signOut(): Promise<void> {
    this.assertNonProduction();
    this.current = null;
    await writeDevSessionCookie(null);
  }
}

/**
 * Resolves the auth adapter at the execution boundary.
 *
 * Supabase is imported lazily so the adapter never enters the client bundle or
 * the production build when it is not configured.
 */
export async function createAuthService(): Promise<AuthPort> {
  const { getEnv, hasSupabaseConfig } = await import("../../../server/config/env");
  if (!hasSupabaseConfig()) {
    if (getEnv().NODE_ENV === "production") {
      throw new AuthNotConfiguredError();
    }
    return new StubAuthService();
  }
  const { SupabaseAuthAdapter } = await import("../../../server/infrastructure/auth/supabase");
  return new SupabaseAuthAdapter();
}
