import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().min(1).max(254).email(),
  password: z.string().min(1).max(200),
  locale: z.string().min(2).max(5),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const mfaChallengeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Expected a 6-digit code"),
  factorId: z.string().min(1),
  locale: z.string().min(2).max(5),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().min(1).max(254).email(),
  locale: z.enum(["pl", "en"]),
});

const strongPasswordSchema = z
  .string()
  .min(12)
  .max(200)
  .regex(/[A-Za-z]/)
  .regex(/\d/);

export const updatePasswordSchema = z
  .object({
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    locale: z.enum(["pl", "en"]),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export type MfaChallengeInput = z.infer<typeof mfaChallengeSchema>;

// Action state shapes + initial values. Kept out of actions.ts because a
// "use server" file may only export async functions — plain object exports
// (like these initial states) are rejected by Next.js at build time.
export type SignInActionState = {
  status: "idle" | "error" | "mfa_required" | "mfa_enrollment_required";
  errorKey?: "invalidCredentials" | "accessDenied" | "genericError";
  factorId?: string;
  challengeId?: string;
  /** SVG data URL from Supabase MFA enroll — shown once during first-time setup. */
  qrCode?: string;
  /** Manual TOTP secret if QR scan is unavailable — never log or persist server-side. */
  totpSecret?: string;
};

export const initialSignInState: SignInActionState = { status: "idle" };

export type PasswordResetRequestState = {
  status: "idle" | "success" | "error";
  errorKey?: "invalidEmail" | "emailRateLimited" | "genericError";
};

export const initialPasswordResetRequestState: PasswordResetRequestState = {
  status: "idle",
};

export type UpdatePasswordState = {
  status: "idle" | "error";
  errorKey?:
    | "invalidPassword"
    | "passwordsDoNotMatch"
    | "recoverySessionExpired"
    | "genericError";
};

export const initialUpdatePasswordState: UpdatePasswordState = {
  status: "idle",
};

export type MfaActionState = {
  status: "idle" | "error" | "success";
  errorKey?: "invalidMfaCode" | "genericError";
};

export const initialMfaState: MfaActionState = { status: "idle" };
