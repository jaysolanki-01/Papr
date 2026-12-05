"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  SERVICE_CATEGORIES,
  BILLING_UNITS,
  COMMON_TAX_RATES,
  CATEGORY_HSN_MAP,
} from "@/lib/utils/constants";
import type { Service } from "@/types";

interface ServiceFormProps {
  service?: Service;
  action: (
    state: { error?: string },
    formData: FormData
  ) => Promise<{ error?: string }>;
}

export function ServiceForm({ service, action }: ServiceFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const [hsn, setHsn] = useState(service?.hsn_sac ?? "");

  const defaultRateRupees =
    service?.default_rate_paise != null
      ? (service.default_rate_paise / 100).toFixed(2)
      : "";

  function handleCategoryChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const mapped = CATEGORY_HSN_MAP[e.target.value];
    if (mapped) setHsn(mapped);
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
          <CardTitle className="text-base">Service Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">
              Service Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              name="name"
              defaultValue={service?.name ?? ""}
              required
              placeholder="e.g. Social Media Marketing"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <select
              id="category"
              name="category"
              defaultValue={service?.category ?? ""}
              onChange={handleCategoryChange}
              className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              <option value="">Select category</option>
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={service?.description ?? ""}
              rows={2}
              placeholder="Brief description of what this service includes"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pricing</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="billing_unit">
              Billing Unit <span className="text-destructive">*</span>
            </Label>
            <select
              id="billing_unit"
              name="billing_unit"
              defaultValue={service?.billing_unit ?? "project"}
              required
              className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              {BILLING_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  Per {unit}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="default_rate">Default Rate (INR)</Label>
            <Input
              id="default_rate"
              name="default_rate"
              type="number"
              min="0"
              step="0.01"
              defaultValue={defaultRateRupees}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hsn_sac">HSN/SAC Code</Label>
            <Input
              id="hsn_sac"
              name="hsn_sac"
              value={hsn}
              onChange={(e) => setHsn(e.target.value)}
              placeholder="998361"
              maxLength={8}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="default_tax_percent">Default Tax (%)</Label>
            <select
              id="default_tax_percent"
              name="default_tax_percent"
              defaultValue={
                service?.default_tax_percent != null
                  ? String(service.default_tax_percent)
                  : ""
              }
              className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
            >
              <option value="">No tax</option>
              {COMMON_TAX_RATES.map((rate) => (
                <option key={rate} value={String(rate)}>
                  {rate}%{rate === 18 ? " (Standard GST)" : ""}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" render={<Link href="/services" />}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? service
              ? "Saving..."
              : "Creating..."
            : service
              ? "Save Changes"
              : "Create Service"}
        </Button>
      </div>
    </form>
  );
}
