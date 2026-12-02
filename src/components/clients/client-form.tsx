"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { INDIAN_STATES } from "@/lib/utils/constants";
import type { Client } from "@/types";

interface ClientFormProps {
  client?: Client;
  action: (
    state: { error?: string },
    formData: FormData
  ) => Promise<{ error?: string }>;
  cancelHref: string;
}

export function ClientForm({ client, action, cancelHref }: ClientFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});

  function handleStateChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const selected = INDIAN_STATES.find((s) => s.name === e.target.value);
    const codeInput = e.target.form?.elements.namedItem(
      "state_code"
    ) as HTMLInputElement | null;
    if (codeInput) {
      codeInput.value = selected?.code ?? "";
    }
  }

  return (
    <form action={formAction} className="space-y-6">
      {state.error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {state.error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="client_name">
              Client Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="client_name"
              name="client_name"
              defaultValue={client?.client_name ?? ""}
              required
              placeholder="Contact person name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company_name">Company Name</Label>
            <Input
              id="company_name"
              name="company_name"
              defaultValue={client?.company_name ?? ""}
              placeholder="Business or organization name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="client_type">Client Type</Label>
            <select
              id="client_type"
              name="client_type"
              defaultValue={client?.client_type ?? ""}
              className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              <option value="">Select type</option>
              <option value="individual">Individual</option>
              <option value="business">Business</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="gstin">GSTIN</Label>
            <Input
              id="gstin"
              name="gstin"
              defaultValue={client?.gstin ?? ""}
              placeholder="22AAAAA0000A1Z5"
              maxLength={15}
              className="uppercase"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contact Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={client?.email ?? ""}
              placeholder="client@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={client?.phone ?? ""}
              placeholder="+91 98765 43210"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="alternate_phone">Alternate Phone</Label>
            <Input
              id="alternate_phone"
              name="alternate_phone"
              type="tel"
              defaultValue={client?.alternate_phone ?? ""}
              placeholder="+91 98765 43210"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              name="website"
              type="url"
              defaultValue={client?.website ?? ""}
              placeholder="https://example.com"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Address</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="billing_address">Billing Address</Label>
            <Textarea
              id="billing_address"
              name="billing_address"
              defaultValue={client?.billing_address ?? ""}
              rows={2}
              placeholder="Street address, building, floor"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="shipping_address">Shipping Address</Label>
            <Textarea
              id="shipping_address"
              name="shipping_address"
              defaultValue={client?.shipping_address ?? ""}
              rows={2}
              placeholder="Leave blank if same as billing"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              name="city"
              defaultValue={client?.city ?? ""}
              placeholder="Ahmedabad"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="state">State</Label>
            <select
              id="state"
              name="state"
              defaultValue={client?.state ?? ""}
              onChange={handleStateChange}
              className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              <option value="">Select state</option>
              {INDIAN_STATES.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="hidden"
              name="state_code"
              defaultValue={client?.state_code ?? ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pincode">Pincode</Label>
            <Input
              id="pincode"
              name="pincode"
              defaultValue={client?.pincode ?? ""}
              placeholder="380001"
              maxLength={6}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="country">Country</Label>
            <Input
              id="country"
              name="country"
              defaultValue={client?.country ?? "India"}
              placeholder="India"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            id="notes"
            name="notes"
            defaultValue={client?.notes ?? ""}
            rows={3}
            placeholder="Internal notes about this client"
          />
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" render={<Link href={cancelHref} />}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? client
              ? "Saving..."
              : "Creating..."
            : client
              ? "Save Changes"
              : "Create Client"}
        </Button>
      </div>
    </form>
  );
}
