import { NextRequest, NextResponse } from "next/server";
import { createSubscriptionOrder } from "@/app/actions/billing";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      plan?: string;
      period?: string;
      billingName?: string;
      billingAddress?: string;
      billingState?: string;
      billingStateCode?: string;
      billingGstin?: string;
    };

    const result = await createSubscriptionOrder(
      body.plan ?? "",
      body.period ?? "",
      {
        billingName: body.billingName ?? "",
        billingAddress: body.billingAddress ?? "",
        billingState: body.billingState ?? "",
        billingStateCode: body.billingStateCode ?? "",
        billingGstin: body.billingGstin,
      }
    );

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create order.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
