import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  User,
  Mail,
  Phone,
  Globe,
  MapPin,
  FileText,
  Receipt,
  Pencil,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getClient, getClientStats } from "@/app/actions/clients";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import type { UserRole } from "@/types";

export default async function ClientDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;
  const canEdit = hasPermission(role, "clients:edit");
  const canViewFinancial = hasPermission(role, "dashboard:view_financial");

  const [client, stats] = await Promise.all([
    getClient(id),
    getClientStats(id),
  ]);

  const address = [
    client.billing_address,
    client.city,
    client.state,
    client.pincode,
    client.country !== "India" ? client.country : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {client.is_deleted && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <Trash2 className="h-4 w-4 shrink-0" />
          <span>This client is in the trash. Restore it from the </span>
          <Link href="/trash" className="font-medium underline underline-offset-2">
            trash page
          </Link>
          <span> to make it active again.</span>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={client.is_deleted ? "/trash" : "/clients"}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {client.client_name}
              </h1>
              {client.is_archived && (
                <Badge variant="secondary">Archived</Badge>
              )}
            </div>
            {client.company_name && (
              <p className="text-sm text-muted-foreground">
                {client.company_name}
              </p>
            )}
          </div>
        </div>
        {canEdit && !client.is_deleted && (
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/clients/${id}/edit`} />}
          >
            <Pencil className="mr-1 h-4 w-4" />
            Edit
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <FileText className="h-4 w-4" />
              <span className="text-xs">Proposals</span>
            </div>
            <p className="mt-1 text-xl font-semibold">{stats.proposalCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Receipt className="h-4 w-4" />
              <span className="text-xs">Invoices</span>
            </div>
            <p className="mt-1 text-xl font-semibold">{stats.invoiceCount}</p>
          </CardContent>
        </Card>
        {canViewFinancial && (
          <>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Total Invoiced</p>
                <p className="mt-1 text-xl font-semibold">
                  {formatCurrency(stats.totalInvoicedPaise)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Total Paid</p>
                <p className="mt-1 text-xl font-semibold">
                  {formatCurrency(stats.totalPaidPaise)}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {client.email && (
              <div className="flex items-center gap-3 text-sm">
                <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                <a
                  href={`mailto:${client.email}`}
                  className="text-primary hover:underline"
                >
                  {client.email}
                </a>
              </div>
            )}
            {client.phone && (
              <div className="flex items-center gap-3 text-sm">
                <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <a
                  href={`tel:${client.phone}`}
                  className="hover:underline"
                >
                  {client.phone}
                </a>
              </div>
            )}
            {client.alternate_phone && (
              <div className="flex items-center gap-3 text-sm">
                <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <a
                  href={`tel:${client.alternate_phone}`}
                  className="hover:underline"
                >
                  {client.alternate_phone}
                </a>
              </div>
            )}
            {client.website && (
              <div className="flex items-center gap-3 text-sm">
                <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
                <a
                  href={client.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {client.website}
                </a>
              </div>
            )}
            {!client.email &&
              !client.phone &&
              !client.alternate_phone &&
              !client.website && (
                <p className="text-sm text-muted-foreground">
                  No contact details added.
                </p>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              {client.client_type === "business" ? (
                <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <User className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="capitalize">
                {client.client_type ?? "Not specified"}
              </span>
            </div>
            {client.gstin && (
              <div className="text-sm">
                <span className="text-muted-foreground">GSTIN: </span>
                <span className="font-mono">{client.gstin}</span>
              </div>
            )}
            {address && (
              <div className="flex items-start gap-3 text-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{address}</span>
              </div>
            )}
            {client.shipping_address && (
              <div className="text-sm">
                <span className="text-muted-foreground">
                  Shipping address:{" "}
                </span>
                <span>{client.shipping_address}</span>
              </div>
            )}
            <Separator />
            <div className="text-xs text-muted-foreground">
              Created {formatDate(client.created_at)}
            </div>
          </CardContent>
        </Card>
      </div>

      {client.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">{client.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
