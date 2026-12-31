import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { TRIAL_DAYS } from "@/config/auth";

export const metadata: Metadata = {
  title: `Start your ${TRIAL_DAYS}-day free trial`,
  description: `Create your Papr account. ${TRIAL_DAYS}-day free trial, no credit card required.`,
};

export default function SignupPage() {
  return <AuthPage defaultTab="signup" />;
}
