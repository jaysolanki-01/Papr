import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getIntegrationSettings } from "@/app/actions/company";
import { IntegrationsForm } from "./integrations-form";

export const metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const { smtp, whatsappNumber, reminders, razorpay } = await getIntegrationSettings();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/settings"
          className="rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
          <p className="text-sm text-muted-foreground">
            Connect your email and WhatsApp for sending invoices.
          </p>
        </div>
      </div>

      <IntegrationsForm smtp={smtp} whatsappNumber={whatsappNumber} reminders={reminders} razorpay={razorpay} />
    </div>
  );
}
