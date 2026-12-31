import Image from "next/image";
import { GeistSans } from "geist/font/sans";
import { WEBSITE_URL } from "@/config/auth";

/**
 * Page frame for sign in, sign up, forgot and reset password. It reproduces the website's layout exactly.
 * The "papr-auth" class scopes the website's dark theme to these pages only, so the rest of the app is unchanged.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={`papr-auth ${GeistSans.variable} relative grid min-h-dvh place-items-center overflow-hidden bg-background px-5 py-12 text-foreground`}>
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[760px] -translate-x-1/2 opacity-50"
        style={{ background: "radial-gradient(closest-side, rgb(237 40 48 / 0.14), transparent)" }} />
      <main className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <a href={WEBSITE_URL} aria-label="Papr home" className="inline-flex min-h-11 items-center">
            <Image src="/brand/papr-logo-dark.png" alt="" width={480} height={142} priority className="h-10 w-auto" />
          </a>
        </div>
        {children}
        <p className="mt-8 text-center text-sm text-muted"><a href={WEBSITE_URL} className="hover:text-white">← Back to website</a></p>
      </main>
    </div>
  );
}

