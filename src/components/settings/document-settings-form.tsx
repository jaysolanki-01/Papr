"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateCompanySettings } from "@/app/actions/company";
import type { CompanySettings } from "@/types";

interface DocumentSettingsFormProps {
  settings: CompanySettings;
}

export function DocumentSettingsForm({ settings }: DocumentSettingsFormProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await updateCompanySettings(formData);
      if (result.success) {
        setMessage("Document settings updated.");
        setError("");
      } else {
        setError(result.error ?? "Failed to update settings.");
        setMessage("");
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      {message && <p className="text-sm text-green-600 dark:text-green-400">{message}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Document Numbering</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice_prefix">Invoice Prefix *</Label>
              <Input
                id="invoice_prefix"
                name="invoice_prefix"
                required
                defaultValue={settings.invoice_prefix}
                placeholder="SPL"
              />
              <p className="text-xs text-muted-foreground">
                e.g. SPL — produces SPL/26-27/001
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proposal_prefix">Proposal Prefix *</Label>
              <Input
                id="proposal_prefix"
                name="proposal_prefix"
                required
                defaultValue={settings.proposal_prefix}
                placeholder="SAR/PROP"
              />
              <p className="text-xs text-muted-foreground">
                e.g. SAR/PROP — produces SAR/PROP/26-27/001
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Default Terms & Notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="default_payment_terms">Default Payment Terms</Label>
            <Textarea
              id="default_payment_terms"
              name="default_payment_terms"
              rows={3}
              defaultValue={settings.default_payment_terms ?? ""}
              placeholder="e.g. Net 30 days from invoice date"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default_invoice_notes">Default Invoice Notes</Label>
            <Textarea
              id="default_invoice_notes"
              name="default_invoice_notes"
              rows={3}
              defaultValue={settings.default_invoice_notes ?? ""}
              placeholder="Notes that appear on every invoice"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default_proposal_terms">
              Default Proposal Terms & Conditions
            </Label>
            <Textarea
              id="default_proposal_terms"
              name="default_proposal_terms"
              rows={3}
              defaultValue={settings.default_proposal_terms ?? ""}
              placeholder="Terms that appear on every proposal"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Authorized Signatory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="authorized_signatory_name">Name</Label>
              <Input
                id="authorized_signatory_name"
                name="authorized_signatory_name"
                defaultValue={settings.authorized_signatory_name ?? ""}
                placeholder="Full name of signatory"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="authorized_signatory_title">Title</Label>
              <Input
                id="authorized_signatory_title"
                name="authorized_signatory_title"
                defaultValue={settings.authorized_signatory_title ?? ""}
                placeholder="e.g. Director, Managing Partner"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : "Save Document Settings"}
        </Button>
      </div>
    </form>
  );
}
