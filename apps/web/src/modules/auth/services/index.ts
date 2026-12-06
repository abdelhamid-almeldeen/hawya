import type { AuthPort, AuthResult, SessionUser } from "../../../server/application/ports";

export type { AuthPort, AuthResult, SessionUser };

export class AuthNotConfiguredError extends Error {
  constructor() {
    super("Auth is not configured");
    this.name = "AuthNotConfiguredError";
  }
}

/**
 * In-memory auth used when Supabase is not configured (local dev and tests).
 * It performs no real authentication and must never be treated as secure.
 */
export class StubAuthService implements AuthPort {
  private current: SessionUser | null = null;

  async getSession(): Promise<SessionUser | null> {
    return this.current;
  }

  async signIn(input: { email: string; password: string }): Promise<AuthResult> {
    void input;
    this.current = { id: "stub-user", email: input.email, fullName: "Stub User" };
    return { user: this.current, error: null };
  }

  async signUp(input: { email: string; password: string; fullName: string }): Promise<AuthResult> {
    void input;
    this.current = { id: "stub-user", email: input.email, fullName: input.fullName };
    return { user: this.current, error: null };
  }

  async signOut(): Promise<void> {
    this.current = null;
  }
}

/**
 * Resolves the auth adapter at the execution boundary.
 *
 * Supabase is imported lazily so the adapter never enters the client bundle or
 * the production build when it is not configured.
 */
export async function createAuthService(): Promise<AuthPort> {
  const { hasSupabaseConfig } = await import("../../../server/config/env");
  if (!hasSupabaseConfig()) {
    return new StubAuthService();
  }
  const { SupabaseAuthAdapter } = await import("../../../server/infrastructure/auth/supabase");
  return new SupabaseAuthAdapter();
}
