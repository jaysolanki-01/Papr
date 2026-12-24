import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  rupeesToPaise,
  calculateLineItemTotal,
  calculateTax,
} from "@/lib/calculations/money";

function nextDate(from: string, frequency: string): string {
  const d = new Date(from);
  switch (frequency) {
    case "weekly":    d.setDate(d.getDate() + 7); break;
    case "monthly":   d.setMonth(d.getMonth() + 1); break;
    case "quarterly": d.setMonth(d.getMonth() + 3); break;
    case "yearly":    d.setFullYear(d.getFullYear() + 1); break;
  }
  return d.toISOString().slice(0, 10);
}

function recalcItem(item: Record<string, number | string | boolean>, isInterstate: boolean) {
  const ratePaise = rupeesToPaise(Number(item.rate));
  const { discountPaise, taxablePaise } = calculateLineItemTotal(
    Number(item.quantity), ratePaise, Number(item.discount_percent ?? 0)
  );
  const taxPercent = Number(item.tax_percent ?? 0);
  const { cgstPaise, sgstPaise, igstPaise, totalTaxPaise } = calculateTax(taxablePaise, taxPercent, isInterstate);
  const halfRate = taxPercent / 2;
  return {
    rate_paise: ratePaise,
    discount_amount_paise: discountPaise,
    taxable_amount_paise: taxablePaise,
    cgst_percent: isInterstate ? 0 : halfRate,
    cgst_amount_paise: isInterstate ? 0 : cgstPaise,
    sgst_percent: isInterstate ? 0 : halfRate,
    sgst_amount_paise: isInterstate ? 0 : sgstPaise,
    igst_percent: isInterstate ? taxPercent : 0,
    igst_amount_paise: isInterstate ? igstPaise : 0,
    total_tax_paise: totalTaxPaise,
    total_paise: taxablePaise + totalTaxPaise,
  };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: templates } = await admin
    .from("recurring_invoices")
    .select("*, client:clients(client_name, billing_address, city, state, pincode, gstin)")
    .eq("is_active", true)
    .lte("next_invoice_date", today)
    .or(`end_date.is.null,end_date.gte.${today}`);

  const stats = { generated: 0, errors: 0 };

  for (const tmpl of templates ?? []) {
    try {
      const client = Array.isArray(tmpl.client) ? tmpl.client[0] : tmpl.client;
      if (!client) continue;

      const clientAddress = [client.billing_address, client.city, client.state, client.pincode]
        .filter(Boolean).join(", ");

      let supplierGstin: string | null = null;
      if (tmpl.is_gst_invoice) {
        const { data: company } = await admin.from("companies").select("gstin").eq("id", tmpl.company_id).single();
        supplierGstin = company?.gstin ?? null;
      }

      const isInterstate: boolean = tmpl.is_interstate;
      const items: Record<string, number | string | boolean>[] = tmpl.items ?? [];

      let subtotalPaise = 0, cgstPaise = 0, sgstPaise = 0, igstPaise = 0, totalTaxPaise = 0;
      for (const item of items) {
        if (item.is_heading) continue;
        const c = recalcItem(item, isInterstate);
        subtotalPaise += c.taxable_amount_paise;
        cgstPaise += c.cgst_amount_paise;
        sgstPaise += c.sgst_amount_paise;
        igstPaise += c.igst_amount_paise;
        totalTaxPaise += c.total_tax_paise;
      }
      const grandTotalPaise = subtotalPaise + totalTaxPaise;

      const invoiceDate = tmpl.next_invoice_date;
      const dueDate = (() => {
        const d = new Date(invoiceDate);
        d.setDate(d.getDate() + (tmpl.due_days ?? 15));
        return d.toISOString().slice(0, 10);
      })();

      // Get next invoice number
      const { data: settings } = await admin
        .from("company_settings")
        .select("invoice_prefix")
        .eq("company_id", tmpl.company_id)
        .single();
      const prefix = settings?.invoice_prefix ?? "INV";
      const { data: lastInv } = await admin
        .from("invoices")
        .select("invoice_number")
        .eq("company_id", tmpl.company_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      let nextNum = 1;
      if (lastInv?.invoice_number) {
        const m = lastInv.invoice_number.match(/(\d+)$/);
        if (m) nextNum = parseInt(m[1]) + 1;
      }
      const invoiceNumber = `${prefix}-${String(nextNum).padStart(4, "0")}`;

      const { data: invoice, error: invErr } = await admin
        .from("invoices")
        .insert({
          company_id: tmpl.company_id,
          client_id: tmpl.client_id,
          recurring_invoice_id: tmpl.id,
          invoice_date: invoiceDate,
          due_date: dueDate,
          invoice_number: invoiceNumber,
          invoice_type: tmpl.invoice_type,
          is_gst_invoice: tmpl.is_gst_invoice,
          is_interstate: isInterstate,
          place_of_supply: tmpl.place_of_supply,
          client_name_snapshot: client.client_name,
          client_address_snapshot: clientAddress || null,
          client_gstin_snapshot: client.gstin || null,
          supplier_gstin: supplierGstin,
          subtotal_paise: subtotalPaise,
          discount_amount_paise: 0,
          taxable_amount_paise: subtotalPaise,
          cgst_amount_paise: cgstPaise,
          sgst_amount_paise: sgstPaise,
          igst_amount_paise: igstPaise,
          total_tax_paise: totalTaxPaise,
          grand_total_paise: grandTotalPaise,
          amount_paid_paise: 0,
          outstanding_paise: grandTotalPaise,
          payment_terms: tmpl.payment_terms,
          notes: tmpl.notes,
          status: "draft",
          created_by: tmpl.created_by,
        })
        .select("id")
        .single();

      if (invErr || !invoice) { stats.errors++; continue; }

      // Insert line items
      const itemRows = items.map((item, idx) => {
        const calc = item.is_heading
          ? { rate_paise: 0, discount_amount_paise: 0, taxable_amount_paise: 0, cgst_percent: 0, cgst_amount_paise: 0, sgst_percent: 0, sgst_amount_paise: 0, igst_percent: 0, igst_amount_paise: 0, total_tax_paise: 0, total_paise: 0 }
          : recalcItem(item, isInterstate);
        return {
          invoice_id: invoice.id,
          sort_order: idx + 1,
          description: String(item.description),
          hsn_sac: item.hsn_sac ? String(item.hsn_sac) : null,
          quantity: item.is_heading ? 1 : Number(item.quantity),
          unit: String(item.unit ?? ""),
          is_heading: Boolean(item.is_heading),
          parent_item_id: null,
          ...calc,
        };
      });

      await admin.from("invoice_items").insert(itemRows);

      // Advance next_invoice_date
      const newNextDate = nextDate(tmpl.next_invoice_date, tmpl.frequency);
      await admin
        .from("recurring_invoices")
        .update({ next_invoice_date: newNextDate, last_generated_at: new Date().toISOString() })
        .eq("id", tmpl.id);

      stats.generated++;
    } catch {
      stats.errors++;
    }
  }

  return NextResponse.json({ ok: true, ...stats });
}
