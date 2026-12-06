"use server";

import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";
import { toActionError } from "@/lib/errors/action-error";
import { SignUpInputSchema } from "../schemas";
import { createAuthService } from "../services";

export type SignUpState = { error: string | null };

export async function signUpAction(
  _previous: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const parsed = SignUpInputSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      error: first?.message ?? "Please provide a valid name, email, and 8+ character password.",
    };
  }

  try {
    const auth = await createAuthService();
    const result = await auth.signUp(parsed.data);

    if (result.error || !result.user) {
      return { error: result.error ?? "Sign up failed." };
    }

    redirect(ROUTES.dashboard);
  } catch (error) {
    return { error: toActionError(error).message };
  }
}
