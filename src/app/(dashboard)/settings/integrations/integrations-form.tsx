"use client";

import { useState, useTransition } from "react";
import { Save, Eye, EyeOff, CheckCircle, AlertCircle, Wifi, Bell, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateIntegrationSettings } from "@/app/actions/company";

interface IntegrationsFormProps {
  smtp: {
    host?: string;
    port?: number;
    user?: string;
    fromName?: string;
    fromEmail?: string;
    configured: boolean;
  };
  whatsappNumber: string | null;
  reminders: {
    enabled: boolean;
    daysBefore: number;
    overdueDays: number[];
  };
  razorpay: {
    keyId: string;
    configured: boolean;
  };
}

export function IntegrationsForm({ smtp, whatsappNumber, reminders, razorpay }: IntegrationsFormProps) {
  const [showPass, setShowPass] = useState(false);
  const [remindersEnabled, setRemindersEnabled] = useState(reminders.enabled);
  const OVERDUE_OPTIONS = [1, 3, 7, 14, 21, 30];
  const [selectedOverdueDays, setSelectedOverdueDays] = useState<number[]>(reminders.overdueDays);
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("idle");
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await updateIntegrationSettings(formData);
      if (result.success) {
        setState("saved");
        setTimeout(() => setState("idle"), 3000);
      } else {
        setState("error");
        setErrorMsg(result.error ?? "Failed to save");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">

      {/* SMTP */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
            <Wifi className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <h3 className="font-medium">Email (SMTP)</h3>
            <p className="text-xs text-muted-foreground">
              Configure your outgoing mail server for sending invoices by email.
            </p>
          </div>
          {smtp.configured && (
            <span className="ml-auto flex items-center gap-1 rounded-full bg-green-950/40 px-2 py-0.5 text-xs text-green-400">
              <CheckCircle className="h-3 w-3" /> Connected
            </span>
          )}
        </div>

        <div className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="smtp_host">SMTP Host</Label>
            <Input
              id="smtp_host"
              name="smtp_host"
              defaultValue={smtp.host}
              placeholder="smtp.hostinger.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp_port">Port</Label>
            <Input
              id="smtp_port"
              name="smtp_port"
              type="number"
              defaultValue={smtp.port ?? 465}
              placeholder="465"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp_user">Username / Email</Label>
            <Input
              id="smtp_user"
              name="smtp_user"
              type="email"
              defaultValue={smtp.user}
              placeholder="invoices@yourcompany.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp_pass">
              Password{smtp.configured ? " (leave blank to keep current)" : ""}
            </Label>
            <div className="relative">
              <Input
                id="smtp_pass"
                name="smtp_pass"
                type={showPass ? "text" : "password"}
                placeholder={smtp.configured ? "••••••••" : "Enter password"}
                className="pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp_from_name">From Name</Label>
            <Input
              id="smtp_from_name"
              name="smtp_from_name"
              defaultValue={smtp.fromName}
              placeholder="Acme Corp"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp_from_email">From Email</Label>
            <Input
              id="smtp_from_email"
              name="smtp_from_email"
              type="email"
              defaultValue={smtp.fromEmail}
              placeholder="invoices@yourcompany.com"
            />
          </div>
        </div>
      </section>

      {/* WhatsApp */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-950/40">
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-green-400">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
          </div>
          <div>
            <h3 className="font-medium">WhatsApp</h3>
            <p className="text-xs text-muted-foreground">
              Your WhatsApp Business number. Clients can reply to invoice messages here.
            </p>
          </div>
          {whatsappNumber && (
            <span className="ml-auto flex items-center gap-1 rounded-full bg-green-950/40 px-2 py-0.5 text-xs text-green-400">
              <CheckCircle className="h-3 w-3" /> Configured
            </span>
          )}
        </div>

        <div className="rounded-lg border border-border p-4">
          <div className="space-y-1.5">
            <Label htmlFor="whatsapp_number">WhatsApp Business Number</Label>
            <Input
              id="whatsapp_number"
              name="whatsapp_number"
              defaultValue={whatsappNumber ?? ""}
              placeholder="+91 98765 43210 (with country code)"
            />
            <p className="text-xs text-muted-foreground">
              Include country code, e.g. +919876543210. Clients will be directed to this number when replying.
            </p>
          </div>
        </div>
      </section>

      {/* Automated Reminders */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
            <Bell className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <h3 className="font-medium">Automated Reminders</h3>
            <p className="text-xs text-muted-foreground">
              Automatically email clients for unpaid invoices and pending proposals.
            </p>
          </div>
          <span className={`ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${remindersEnabled ? "bg-green-950/40 text-green-400" : "bg-muted text-muted-foreground"}`}>
            {remindersEnabled ? <><CheckCircle className="h-3 w-3" /> Active</> : "Off"}
          </span>
        </div>

        <div className="rounded-lg border border-border p-4 space-y-5">
          {/* Enable toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Enable automatic reminders</p>
              <p className="text-xs text-muted-foreground">Runs daily at 9 AM. Requires SMTP to be configured.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={remindersEnabled}
              onClick={() => setRemindersEnabled(v => !v)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${remindersEnabled ? "bg-green-600" : "bg-muted"}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${remindersEnabled ? "translate-x-6" : "translate-x-1"}`} />
            </button>
            <input type="hidden" name="reminders_enabled" value={remindersEnabled ? "1" : "0"} />
          </div>

          {remindersEnabled && (
            <>
              {/* Days before due */}
              <div className="space-y-1.5">
                <Label htmlFor="reminder_days_before">Send first reminder</Label>
                <select
                  id="reminder_days_before"
                  name="reminder_days_before"
                  defaultValue={reminders.daysBefore}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="1">1 day before due date</option>
                  <option value="2">2 days before due date</option>
                  <option value="3">3 days before due date</option>
                  <option value="5">5 days before due date</option>
                  <option value="7">7 days before due date</option>
                </select>
                <p className="text-xs text-muted-foreground">Also sends a reminder on the due date.</p>
              </div>

              {/* Overdue follow-ups */}
              <div className="space-y-2">
                <Label>Follow up when overdue by</Label>
                <div className="flex flex-wrap gap-2">
                  {OVERDUE_OPTIONS.map(day => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedOverdueDays(prev =>
                        prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort((a, b) => a - b)
                      )}
                      className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                        selectedOverdueDays.includes(day)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-border hover:border-foreground"
                      }`}
                    >
                      {day} day{day > 1 ? "s" : ""}
                    </button>
                  ))}
                </div>
                <input type="hidden" name="reminder_overdue_days" value={selectedOverdueDays.join(",")} />
                <p className="text-xs text-muted-foreground">Reminders are spaced at least 20 hours apart to avoid spam.</p>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Actions */}
      {/* Razorpay */}
      <div className="rounded-xl border p-5 space-y-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Online Payments (Razorpay)</h2>
          {razorpay.configured && (
            <span className="ml-auto text-xs text-green-400 flex items-center gap-1">
              <CheckCircle className="h-3 w-3" /> Connected
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Add your Razorpay API keys to generate one-click payment links on invoices. Get them from{" "}
          <span className="text-foreground">razorpay.com → Settings → API Keys</span>.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="razorpay_key_id">Key ID</Label>
            <Input
              id="razorpay_key_id"
              name="razorpay_key_id"
              placeholder="rzp_live_xxxxxxxxxxxx"
              defaultValue={razorpay.keyId}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="razorpay_key_secret">Key Secret</Label>
            <Input
              id="razorpay_key_secret"
              name="razorpay_key_secret"
              type="password"
              placeholder={razorpay.configured ? "••••••••••••••••" : "Enter secret…"}
              autoComplete="new-password"
            />
            {razorpay.configured && (
              <p className="text-xs text-muted-foreground">Leave blank to keep the existing secret.</p>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="razorpay_webhook_secret">Webhook Secret (optional)</Label>
          <Input
            id="razorpay_webhook_secret"
            name="razorpay_webhook_secret"
            type="password"
            placeholder="Set in Razorpay → Webhooks → Secret"
          />
          <p className="text-xs text-muted-foreground">
            Webhook URL to paste in Razorpay: <span className="font-mono text-foreground">https://papr.sarvopaya.com/api/webhooks/razorpay</span> — enables automatic paid status on payment.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Saving…
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              Save Settings
            </span>
          )}
        </Button>

        {state === "saved" && (
          <span className="flex items-center gap-1.5 text-sm text-green-400">
            <CheckCircle className="h-4 w-4" /> Saved
          </span>
        )}
        {state === "error" && (
          <span className="flex items-center gap-1.5 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" /> {errorMsg}
          </span>
        )}
      </div>
    </form>
  );
}
