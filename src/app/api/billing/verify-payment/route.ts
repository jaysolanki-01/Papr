import { NextRequest, NextResponse } from "next/server";
import { verifyAndActivate } from "@/app/actions/billing";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      orderId?: string;
      paymentId?: string;
      signature?: string;
    };

    if (!body.orderId || !body.paymentId || !body.signature) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    const result = await verifyAndActivate(body.orderId, body.paymentId, body.signature);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, invoiceNumber: result.invoiceNumber });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to verify payment.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
