import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getRequiredSession } from "@/lib/session";

const querySchema = z.object({
  period: z.enum(["1m", "3m", "12m"]).default("1m"),
});

const patchSchema = z.object({
  transactionId: z.string().min(1),
  userCategory: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getRequiredSession();
    const { searchParams } = new URL(req.url);
    const { period } = querySchema.parse({ period: searchParams.get("period") ?? "1m" });

    const now = new Date();
    const startDate = new Date(now);
    if (period === "1m") startDate.setMonth(now.getMonth() - 1);
    else if (period === "3m") startDate.setMonth(now.getMonth() - 3);
    else startDate.setFullYear(now.getFullYear() - 1);

    // Start of the start month
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    const transactions = await prisma.transaction.findMany({
      where: {
        account: { userId: session.user.id },
        deletedAt: null,
        date: { gte: startDate },
      },
      orderBy: { date: "desc" },
      include: {
        account: {
          select: { institutionName: true, accountName: true },
        },
      },
    });

    return NextResponse.json({ transactions });
  } catch (err) {
    console.error("Failed to fetch transactions:", err);
    return NextResponse.json(
      { error: { code: "FETCH_ERROR", message: "Failed to fetch transactions" } },
      { status: 500 }
    );
  }
}

// Recategorize a transaction (user override)
export async function PATCH(req: NextRequest) {
  try {
    const session = await getRequiredSession();
    const body = await req.json();
    const { transactionId, userCategory } = patchSchema.parse(body);

    const transaction = await prisma.transaction.findFirst({
      where: {
        id: transactionId,
        account: { userId: session.user.id },
      },
    });

    if (!transaction) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Transaction not found" } },
        { status: 404 }
      );
    }

    const updated = await prisma.transaction.update({
      where: { id: transactionId },
      data: { userCategory },
    });

    return NextResponse.json({ transaction: updated });
  } catch (err) {
    console.error("Failed to update transaction:", err);
    return NextResponse.json(
      { error: { code: "UPDATE_ERROR", message: "Failed to update transaction" } },
      { status: 500 }
    );
  }
}
