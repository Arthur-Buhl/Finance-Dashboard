import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { webhook_type, webhook_code, item_id } = body;

    if (webhook_type === "TRANSACTIONS") {
      switch (webhook_code) {
        case "SYNC_UPDATES_AVAILABLE":
          // In production: trigger a background sync for this item
          console.error(`[webhook] Sync updates available for item ${item_id}`);
          break;

        case "PENDING_EXPIRATION":
          console.error(`[webhook] Consent expiring for item ${item_id}`);
          break;

        case "ERROR":
          console.error(`[webhook] Error for item ${item_id}:`, body.error);
          break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Webhook processing failed:", err);
    return NextResponse.json(
      { error: { code: "WEBHOOK_ERROR", message: "Webhook processing failed" } },
      { status: 500 }
    );
  }
}
