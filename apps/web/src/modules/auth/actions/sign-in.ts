"use server";

import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";
import { toActionError } from "@/lib/errors/action-error";
import { SignInInputSchema } from "../schemas";
import { createAuthService } from "../services";

export type SignInState = { error: string | null };

export async function signInAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = SignInInputSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: "Please provide a valid email and password." };
  }

  try {
    const auth = await createAuthService();
    const result = await auth.signIn(parsed.data);

    if (result.error || !result.user) {
      return { error: result.error ?? "Sign in failed." };
    }

    redirect(ROUTES.dashboard);
  } catch (error) {
    return { error: toActionError(error).message };
  }
}
