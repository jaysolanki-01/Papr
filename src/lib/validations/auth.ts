import { z } from "zod";

export const passwordRules = [
  { id: "len", label: "At least 10 characters", test: (p: string) => p.length >= 10 },
  { id: "lower", label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "upper", label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "digit", label: "A number", test: (p: string) => /\d/.test(p) },
] as const;

export const passwordSchema = z
  .string()
  .max(72, "Password must be 72 characters or fewer")
  .refine((p) => passwordRules.every((r) => r.test(p)), "Password doesn’t meet all the requirements");

const email = z.string().trim().min(1, "Enter your email address").pipe(z.email("Enter a valid email address"));

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  email,
  password: passwordSchema,
  company: z.string().trim().min(2, "Enter your company name").max(100),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+?[0-9][0-9 ()-]{6,17}$/.test(v), "Enter a valid phone number or leave this blank"),
  acceptTerms: z.boolean().refine((v) => v === true, "You need to accept the Terms and Privacy Policy to continue"),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotSchema = z.object({ email });
export type ForgotInput = z.infer<typeof forgotSchema>;

export const resetSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don’t match" });
export type ResetInput = z.infer<typeof resetSchema>;
