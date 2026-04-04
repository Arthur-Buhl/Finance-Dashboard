import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { plaidClient } from "@/lib/plaid";
import { prisma } from "@/lib/db";
import { encrypt } from "@/lib/encrypt";
import { getRequiredSession } from "@/lib/session";

const exchangeSchema = z.object({
  public_token: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getRequiredSession();
    const body = await req.json();
    const { public_token } = exchangeSchema.parse(body);

    // Exchange public token for access token
    const exchangeResponse = await plaidClient.itemPublicTokenExchange({
      public_token,
    });

    const { access_token, item_id } = exchangeResponse.data;

    // Get account details
    const accountsResponse = await plaidClient.accountsGet({
      access_token,
    });

    const encryptedToken = encrypt(access_token);

    // Store each account linked to the user
    for (const account of accountsResponse.data.accounts) {
      await prisma.account.upsert({
        where: { plaidAccountId: account.account_id },
        update: {
          accessToken: encryptedToken,
          accountName: account.name,
          accountType: account.type,
          accountSubtype: account.subtype ?? null,
          mask: account.mask,
        },
        create: {
          userId: session.user.id,
          plaidAccountId: account.account_id,
          plaidItemId: item_id,
          accessToken: encryptedToken,
          institutionName: accountsResponse.data.item.institution_id ?? null,
          accountName: account.name,
          accountType: account.type,
          accountSubtype: account.subtype ?? null,
          mask: account.mask,
        },
      });
    }

    return NextResponse.json({ success: true, accounts: accountsResponse.data.accounts.length });
  } catch (err) {
    console.error("Token exchange failed:", err);
    return NextResponse.json(
      { error: { code: "EXCHANGE_ERROR", message: "Failed to exchange token" } },
      { status: 500 }
    );
  }
}
