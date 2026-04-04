import { NextResponse } from "next/server";
import { CountryCode, Products } from "plaid";
import { plaidClient } from "@/lib/plaid";
import { getRequiredSession } from "@/lib/session";

export async function POST() {
  try {
    const session = await getRequiredSession();

    const response = await plaidClient.linkTokenCreate({
      user: { client_user_id: session.user.id },
      client_name: "Finance Dashboard",
      products: [Products.Transactions],
      country_codes: [CountryCode.Fr],
      language: "fr",
    });

    return NextResponse.json({ link_token: response.data.link_token });
  } catch (err) {
    console.error("Failed to create link token:", err);
    return NextResponse.json(
      { error: { code: "LINK_TOKEN_ERROR", message: "Failed to create link token" } },
      { status: 500 }
    );
  }
}
