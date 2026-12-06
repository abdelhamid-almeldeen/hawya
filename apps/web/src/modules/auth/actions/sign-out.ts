"use server";

import { redirect } from "next/navigation";
import { ROUTES } from "../../../lib/constants/routes";
import { createAuthService } from "../services";

export async function signOutAction(): Promise<void> {
  const auth = await createAuthService();
  await auth.signOut();
  redirect(ROUTES.login);
}
