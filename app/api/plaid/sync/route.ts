import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { RemovedTransaction, Transaction } from "plaid";
import { plaidClient } from "@/lib/plaid";
import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/encrypt";
import { getRequiredSession } from "@/lib/session";

const syncSchema = z.object({
  accountId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getRequiredSession();
    const body = await req.json();
    const { accountId } = syncSchema.parse(body);

    const account = await prisma.account.findFirst({
      where: { id: accountId, userId: session.user.id },
    });

    if (!account) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Account not found" } },
        { status: 404 }
      );
    }

    const accessToken = decrypt(account.accessToken);
    let cursor = account.syncCursor ?? undefined;
    let hasMore = true;

    let added: Transaction[] = [];
    let modified: Transaction[] = [];
    let removed: RemovedTransaction[] = [];

    // Paginate through all available updates
    while (hasMore) {
      const response = await plaidClient.transactionsSync({
        access_token: accessToken,
        cursor,
      });

      added = added.concat(response.data.added);
      modified = modified.concat(response.data.modified);
      removed = removed.concat(response.data.removed);
      hasMore = response.data.has_more;
      cursor = response.data.next_cursor;
    }

    // Process added transactions
    for (const txn of added) {
      await prisma.transaction.upsert({
        where: { plaidId: txn.transaction_id },
        update: {
          amount: Math.round(txn.amount * 100),
          isoCurrencyCode: txn.iso_currency_code ?? "USD",
          name: txn.name,
          merchantName: txn.merchant_name ?? null,
          date: new Date(txn.date),
          pending: txn.pending,
          categoryPrimary: txn.personal_finance_category?.primary ?? null,
          categoryDetailed: txn.personal_finance_category?.detailed ?? null,
        },
        create: {
          accountId: account.id,
          plaidId: txn.transaction_id,
          amount: Math.round(txn.amount * 100),
          isoCurrencyCode: txn.iso_currency_code ?? "USD",
          name: txn.name,
          merchantName: txn.merchant_name ?? null,
          date: new Date(txn.date),
          pending: txn.pending,
          categoryPrimary: txn.personal_finance_category?.primary ?? null,
          categoryDetailed: txn.personal_finance_category?.detailed ?? null,
        },
      });
    }

    // Process modified transactions
    for (const txn of modified) {
      await prisma.transaction.updateMany({
        where: { plaidId: txn.transaction_id },
        data: {
          amount: Math.round(txn.amount * 100),
          name: txn.name,
          merchantName: txn.merchant_name ?? null,
          date: new Date(txn.date),
          pending: txn.pending,
          categoryPrimary: txn.personal_finance_category?.primary ?? null,
          categoryDetailed: txn.personal_finance_category?.detailed ?? null,
        },
      });
    }

    // Soft-delete removed transactions
    for (const txn of removed) {
      if (txn.transaction_id) {
        await prisma.transaction.updateMany({
          where: { plaidId: txn.transaction_id },
          data: { deletedAt: new Date() },
        });
      }
    }

    // Update cursor
    await prisma.account.update({
      where: { id: account.id },
      data: { syncCursor: cursor },
    });

    return NextResponse.json({
      added: added.length,
      modified: modified.length,
      removed: removed.length,
    });
  } catch (err) {
    console.error("Transaction sync failed:", err);
    return NextResponse.json(
      { error: { code: "SYNC_ERROR", message: "Failed to sync transactions" } },
      { status: 500 }
    );
  }
}
