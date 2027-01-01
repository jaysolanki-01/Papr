"use client";

import { useState, useTransition } from "react";
import { updateLegalSettings } from "@/app/actions/legal-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Scale, Info } from "lucide-react";

interface LegalSettings {
  legal_advocate_name: string | null;
  legal_advocate_bar_no: string | null;
  legal_registered_address: string | null;
  legal_notice_period_days: number | null;
}

interface Props {
  settings: LegalSettings | null;
}

export function LegalSettingsForm({ settings }: Props) {
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSuccess(false);
    setError("");
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await updateLegalSettings(formData);
      if (result.success) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(result.error ?? "Failed to save");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Advocate details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Scale className="h-4 w-4" />
            Advocate Details
          </CardTitle>
          <CardDescription>
            Optional. If provided, the notice will be signed "Through Advocate" — which carries more legal weight.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="legal_advocate_name">Advocate Name</Label>
              <Input
                id="legal_advocate_name"
                name="legal_advocate_name"
                defaultValue={settings?.legal_advocate_name ?? ""}
                placeholder="Adv. Ramesh Kumar"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="legal_advocate_bar_no">Bar Registration No.</Label>
              <Input
                id="legal_advocate_bar_no"
                name="legal_advocate_bar_no"
                defaultValue={settings?.legal_advocate_bar_no ?? ""}
                placeholder="GJ/12345/2010"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Legal address */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registered / Legal Address</CardTitle>
          <CardDescription>
            Address used on legal notices. Leave blank to use your company address.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="legal_registered_address">Legal Address</Label>
            <Textarea
              id="legal_registered_address"
              name="legal_registered_address"
              defaultValue={settings?.legal_registered_address ?? ""}
              placeholder="Shop no. 1, Silver Habitat, Near Royal Restaurant, Ahmedabad, Gujarat – 382415"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Notice period */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Default Notice Period</CardTitle>
          <CardDescription>
            How many days the client has to respond before legal action. 15 days is standard for most civil matters in India.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-w-xs">
            <Label htmlFor="legal_notice_period_days">Notice Period (days)</Label>
            <select
              id="legal_notice_period_days"
              name="legal_notice_period_days"
              defaultValue={settings?.legal_notice_period_days ?? 15}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value={7}>7 days</option>
              <option value={15}>15 days</option>
              <option value={30}>30 days</option>
              <option value={60}>60 days</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Disclaimer info */}
      <div className="flex items-start gap-3 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-1">
          <p className="font-medium">About this feature</p>
          <p>
            Papr generates a formal demand notice PDF. This is a document generator — not a law firm. Every notice includes a disclaimer stating it was generated by Papr and does not constitute legal advice.
          </p>
          <p>
            You can send the notice by email, WhatsApp, or registered post. For actual court proceedings, always consult a qualified advocate.
          </p>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {success && <p className="text-sm text-green-600 dark:text-green-400">Legal settings saved.</p>}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save Legal Settings"}
        </Button>
      </div>
    </form>
  );
}
