import Link from "next/link";
import { ArrowLeft, Pencil, Download, Trash2, Eye } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import { getInvoice, getInvoiceItems, getInvoiceSendData } from "@/app/actions/invoices";
import { getLegalNoticeSendData } from "@/app/actions/legal-notice";
import { createClient } from "@/lib/supabase/server";
import { InvoiceActions } from "@/components/invoices/invoice-actions";
import { InvoiceSendButtons } from "@/components/invoices/invoice-send-buttons";
import { PaymentLinkButton } from "@/components/invoices/payment-link-button";
import { LegalNoticeButton } from "@/components/invoices/legal-notice-button";
import { InvoicePdfPreview } from "@/components/invoices/invoice-pdf-preview";
import { formatCurrency } from "@/lib/calculations/money";
import { formatDate } from "@/lib/utils/dates";
import type { UserRole, InvoiceStatus } from "@/types";
const statusColors: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "secondary",
  issued: "default",
  partially_paid: "outline",
  paid: "default",
  overdue: "destructive",
  cancelled: "destructive",
};

export default async function InvoiceDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const supabase = await createClient();
  const canManageLegal = hasPermission(role, "legal:manage");

  const [invoice, items, sendData, companyRes, legalSendData] = await Promise.all([
    getInvoice(id),
    getInvoiceItems(id),
    getInvoiceSendData(id),
    supabase.from("companies").select("payment_qr_url").eq("id", profile.company_id).single(),
    canManageLegal ? getLegalNoticeSendData(id).catch(() => null) : Promise.resolve(null),
  ]);
  const paymentQrUrl = (companyRes.data as { payment_qr_url?: string | null } | null)?.payment_qr_url ?? null;

  const canEdit =
    hasPermission(role, "invoices:edit_draft") && invoice.status === "draft";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {invoice.is_deleted && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <Trash2 className="h-4 w-4 shrink-0" />
          <span>This invoice is in the trash. Restore it from the </span>
          <Link href="/trash" className="font-medium underline underline-offset-2">trash page</Link>
          <span> to make it active again.</span>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={invoice.is_deleted ? "/trash" : "/invoices"}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl">
                {invoice.invoice_number ?? "Draft Invoice"}
              </h1>
              <Badge variant={statusColors[invoice.status] ?? "secondary"}>
                {invoice.status.replace(/_/g, " ")}
              </Badge>
              {invoice.is_gst_invoice && (
                <Badge variant="outline">GST</Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {invoice.client_name_snapshot}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!invoice.is_deleted && hasPermission(role, "invoices:view") && (
            <InvoiceSendButtons invoiceId={id} sendData={sendData} />
          )}
          {!invoice.is_deleted && invoice.status !== "draft" && invoice.status !== "cancelled" && invoice.status !== "paid" && (
            <PaymentLinkButton invoiceId={id} existingUrl={invoice.razorpay_payment_link_url} />
          )}
          {!invoice.is_deleted && canManageLegal && legalSendData && (invoice.status === "overdue" || invoice.status === "issued" || invoice.status === "partially_paid") && (
            <LegalNoticeButton
              invoiceId={id}
              invoiceNumber={invoice.invoice_number}
              clientName={invoice.client_name_snapshot}
              outstandingPaise={invoice.outstanding_paise}
              dueDate={invoice.due_date}
              noticeSentAt={invoice.legal_notice_sent_at ?? null}
              noticePeriodDays={legalSendData.noticePeriodDays}
              clientEmail={legalSendData.clientEmail}
              clientPhone={legalSendData.clientPhone}
              accessToken={legalSendData.accessToken}
              companyName={legalSendData.companyName}
            />
          )}
          <Button
            variant="outline"
            size="sm"
            render={<a href={`/api/invoices/${id}/pdf`} target="_blank" rel="noopener noreferrer" />}
          >
            <Eye className="mr-1 h-4 w-4" />
            View PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<a href={`/api/invoices/${id}/pdf?download=1`} download />}
          >
            <Download className="mr-1 h-4 w-4" />
            Download
          </Button>
          {canEdit && (
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/invoices/${id}/edit`} />}
            >
              <Pencil className="mr-1 h-4 w-4" />
              Edit
            </Button>
          )}
        </div>
      </div>

      <InvoiceActions
        invoiceId={id}
        status={invoice.status as InvoiceStatus}
        canIssue={hasPermission(role, "invoices:issue")}
        canCancel={hasPermission(role, "invoices:cancel")}
        hasPaidAmount={invoice.amount_paid_paise > 0}
        isOwner={role === "owner"}
      />

      {invoice.status === "cancelled" && invoice.cancellation_reason && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-sm text-destructive">
              Cancellation Reason
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">
              {invoice.cancellation_reason}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Invoice Date</p>
            <p className="mt-1 text-sm font-medium">
              {formatDate(invoice.invoice_date)}
            </p>
          </CardContent>
        </Card>
        {invoice.due_date && (
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Due Date</p>
              <p className="mt-1 text-sm font-medium">
                {formatDate(invoice.due_date)}
              </p>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Grand Total</p>
            <p className="mt-1 text-lg font-semibold">
              {formatCurrency(invoice.grand_total_paise)}
            </p>
          </CardContent>
        </Card>
      </div>

      {invoice.status !== "draft" && invoice.status !== "cancelled" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Amount Paid</p>
              <p className="mt-1 text-sm font-medium text-green-600 dark:text-green-400">
                {formatCurrency(invoice.amount_paid_paise)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Outstanding</p>
              <p className="mt-1 text-sm font-medium text-orange-600 dark:text-orange-400">
                {formatCurrency(invoice.outstanding_paise)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {invoice.status !== "draft" && invoice.status !== "cancelled" && paymentQrUrl && (
        <div className="flex flex-col items-center gap-2 py-2">
          <p className="text-xs text-muted-foreground">Pay via UPI</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={paymentQrUrl}
            alt="UPI QR Code"
            className="w-48 h-48 object-contain"
          />
        </div>
      )}

      {invoice.client_address_snapshot && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Billing Address</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">
              {invoice.client_name_snapshot}
            </p>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {invoice.client_address_snapshot}
            </p>
            {invoice.client_gstin_snapshot && (
              <p className="mt-1 text-xs text-muted-foreground">
                GSTIN: {invoice.client_gstin_snapshot}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <InvoicePdfPreview invoiceId={id} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Qty</TableHead>
                <TableHead className="hidden sm:table-cell text-right">Rate</TableHead>
                <TableHead className="hidden sm:table-cell text-right">
                  Tax
                </TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium">{item.description}</p>
                      <p className="sm:hidden text-xs text-muted-foreground">
                        {item.quantity} {item.unit} × {formatCurrency(item.rate_paise)}
                      </p>
                      {item.discount_amount_paise > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Discount {Number(item.discount_percent)}%: -{formatCurrency(item.discount_amount_paise)}
                        </p>
                      )}
                      {item.hsn_sac && (
                        <p className="text-xs text-muted-foreground">
                          HSN/SAC: {item.hsn_sac}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm">
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm">
                    {formatCurrency(item.rate_paise)}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm">
                    {item.igst_percent > 0
                      ? `${item.igst_percent}% IGST`
                      : item.cgst_percent > 0
                        ? `${item.cgst_percent}% + ${item.sgst_percent}%`
                        : "0%"}
                  </TableCell>
                  <TableCell className="text-right text-sm font-medium whitespace-nowrap">
                    {formatCurrency(item.total_paise)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>

          <Separator className="my-3" />

          <div className="space-y-1 text-right text-sm">
            <p className="text-muted-foreground">
              Subtotal: {formatCurrency(invoice.subtotal_paise)}
            </p>
            {invoice.discount_amount_paise > 0 && (
              <p className="text-muted-foreground">
                Discount: -{formatCurrency(invoice.discount_amount_paise)}
              </p>
            )}
            {invoice.is_gst_invoice && !invoice.is_interstate && (
              <>
                <p className="text-muted-foreground">
                  CGST: {formatCurrency(invoice.cgst_amount_paise)}
                </p>
                <p className="text-muted-foreground">
                  SGST: {formatCurrency(invoice.sgst_amount_paise)}
                </p>
              </>
            )}
            {invoice.is_gst_invoice && invoice.is_interstate && (
              <p className="text-muted-foreground">
                IGST: {formatCurrency(invoice.igst_amount_paise)}
              </p>
            )}
            {!invoice.is_gst_invoice && invoice.total_tax_paise > 0 && (
              <p className="text-muted-foreground">
                Tax: {formatCurrency(invoice.total_tax_paise)}
              </p>
            )}
            <p className="text-lg font-semibold">
              Grand Total: {formatCurrency(invoice.grand_total_paise)}
            </p>
          </div>
        </CardContent>
      </Card>

      {invoice.is_gst_invoice && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">GST Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {invoice.supplier_gstin && (
              <p>
                <span className="text-muted-foreground">Supplier GSTIN:</span>{" "}
                {invoice.supplier_gstin}
              </p>
            )}
            {invoice.client_gstin_snapshot && (
              <p>
                <span className="text-muted-foreground">Client GSTIN:</span>{" "}
                {invoice.client_gstin_snapshot}
              </p>
            )}
            {invoice.place_of_supply && (
              <p>
                <span className="text-muted-foreground">Place of Supply:</span>{" "}
                {invoice.place_of_supply}
              </p>
            )}
            <p>
              <span className="text-muted-foreground">Supply Type:</span>{" "}
              {invoice.is_interstate ? "Interstate (IGST)" : "Intrastate (CGST + SGST)"}
            </p>
          </CardContent>
        </Card>
      )}

      {(invoice.payment_terms || invoice.notes) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Additional Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {invoice.payment_terms && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Payment Terms
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {invoice.payment_terms}
                </p>
              </div>
            )}
            {invoice.notes && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">
                  {invoice.notes}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="text-xs text-muted-foreground">
        Created {formatDate(invoice.created_at)}
        {invoice.issued_at && ` · Issued ${formatDate(invoice.issued_at)}`}
        {invoice.cancelled_at &&
          ` · Cancelled ${formatDate(invoice.cancelled_at)}`}
      </div>
    </div>
  );
}
