import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Email verified",
  robots: { index: false, follow: false },
};

/**
 * Shown right after someone clicks "Confirm email address" in the sign-up email.
 * They are already signed in at this point. "Continue" goes to /dashboard; anyone who has not set up a company
 * yet is sent on to the company setup page from there.
 */
export default function EmailVerifiedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <Image src="/logo-icon.png" alt="Papr" width={40} height={40} className="rounded-xl" />
          <div aria-hidden className="grid size-12 place-items-center rounded-full bg-green-500/15 text-2xl text-green-500">✓</div>
          <h1 className="text-2xl font-semibold tracking-tight">Thank you for registering</h1>
          <p className="text-sm text-muted-foreground">Your email address has been verified. Next, set up your company to start your free trial.</p>
        </div>
        <Button render={<Link href="/dashboard" />} className="h-11 w-full">Continue</Button>
      </div>
    </div>
  );
}
