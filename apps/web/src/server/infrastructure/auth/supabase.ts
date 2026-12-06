import "server-only";
import type { AuthPort, AuthResult, SessionUser } from "@/server/application/ports";
import { createSupabaseServerClient } from "../database/supabase";

/**
 * Supabase Auth adapter.
 *
 * Delegates identity to Supabase Auth. Session state is read from cookies via
 * the RLS-scoped server client. Passwords are never handled by application code
 * beyond forwarding them to Supabase.
 */
export class SupabaseAuthAdapter implements AuthPort {
  async getSession(): Promise<SessionUser | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return {
      id: data.user.id,
      email: data.user.email ?? "",
      fullName: data.user.user_metadata?.full_name ?? null,
    };
  }

  async signIn(input: { email: string; password: string }): Promise<AuthResult> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword(input);
    if (error || !data.user) return { user: null, error: error?.message ?? "Sign in failed" };
    return { user: toSessionUser(data.user), error: null };
  }

  async signUp(input: { email: string; password: string; fullName: string }): Promise<AuthResult> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { full_name: input.fullName } },
    });
    if (error || !data.user) return { user: null, error: error?.message ?? "Sign up failed" };
    return { user: toSessionUser(data.user), error: null };
  }

  async signOut(): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
}

function toSessionUser(user: {
  id: string;
  email?: string | undefined;
  user_metadata?: Record<string, unknown>;
}): SessionUser {
  return {
    id: user.id,
    email: user.email ?? "",
    fullName: (user.user_metadata?.full_name as string | undefined) ?? null,
  };
}
