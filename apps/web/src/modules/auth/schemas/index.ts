import { z } from "zod";

export const SignInInputSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(256),
});
export type SignInInput = z.infer<typeof SignInInputSchema>;

export const SignUpInputSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(256),
  fullName: z.string().min(1).max(120),
});
export type SignUpInput = z.infer<typeof SignUpInputSchema>;
