import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveCategory, APP_CATEGORIES } from "@/lib/categories";
import { DashboardShell } from "@/components/dashboard-shell";
import { SpendingChart } from "@/components/spending-chart";
import { TransactionList } from "@/components/transaction-list";
import { PeriodFilter } from "@/components/period-filter";
import { MonthlyTrendChart } from "@/components/monthly-trend-chart";
import { EmptyState } from "@/components/empty-state";

interface DashboardPageProps {
  searchParams: { period?: string };
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");

  const period = searchParams.period ?? "1m";
  const now = new Date();
  const startDate = new Date(now);

  if (period === "3m") startDate.setMonth(now.getMonth() - 3);
  else if (period === "12m") startDate.setFullYear(now.getFullYear() - 1);
  else startDate.setMonth(now.getMonth() - 1);

  startDate.setDate(1);
  startDate.setHours(0, 0, 0, 0);

  const accounts = await prisma.account.findMany({
    where: { userId: session.user.id },
    select: { id: true },
  });

  const transactions = await prisma.transaction.findMany({
    where: {
      accountId: { in: accounts.map((a) => a.id) },
      deletedAt: null,
      date: { gte: startDate },
    },
    orderBy: { date: "desc" },
    include: {
      account: { select: { institutionName: true, accountName: true } },
    },
  });

  // Aggregate spending by category (exclude income)
  const categoryTotals: Record<string, number> = {};
  for (const txn of transactions) {
    const cat = resolveCategory(txn.categoryPrimary, txn.userCategory);
    if (cat.slug === "income") continue;
    if (txn.amount <= 0) continue;
    categoryTotals[cat.slug] = (categoryTotals[cat.slug] ?? 0) + txn.amount;
  }

  const chartData = Object.entries(categoryTotals)
    .map(([slug, total]) => {
      const cat = APP_CATEGORIES.find((c) => c.slug === slug)!;
      return { name: cat.label, value: total, color: cat.color };
    })
    .sort((a, b) => b.value - a.value);

  const totalSpending = chartData.reduce((sum, d) => sum + d.value, 0);

  // Aggregate monthly spending & income
  const monthlyMap: Record<string, { spending: number; income: number }> = {};
  for (const txn of transactions) {
    const monthKey = txn.date.toLocaleDateString("fr-FR", {
      month: "short",
      year: "2-digit",
    });
    if (!monthlyMap[monthKey]) monthlyMap[monthKey] = { spending: 0, income: 0 };
    if (txn.amount > 0) {
      monthlyMap[monthKey].spending += txn.amount;
    } else {
      monthlyMap[monthKey].income += Math.abs(txn.amount);
    }
  }
  const monthlyData = Object.entries(monthlyMap)
    .map(([month, data]) => ({ month, ...data }))
    .reverse();

  const serializedTransactions = transactions.map((t) => ({
    id: t.id,
    name: t.name,
    merchantName: t.merchantName,
    amount: t.amount,
    date: t.date.toISOString(),
    pending: t.pending,
    categoryPrimary: t.categoryPrimary,
    userCategory: t.userCategory,
    accountName: t.account.accountName,
  }));

  if (transactions.length === 0) {
    return (
      <DashboardShell>
        <EmptyState />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-100">Tableau de bord</h1>
          <p className="text-gray-500">Vue d&apos;ensemble de vos dépenses</p>
        </div>
        <PeriodFilter current={period} />
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-6 shadow-lg shadow-black/20">
          <h2 className="mb-4 text-lg font-semibold text-gray-100">Dépenses par catégorie</h2>
          <SpendingChart data={chartData} total={totalSpending} />
        </div>

        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-6 shadow-lg shadow-black/20">
          <h2 className="mb-4 text-lg font-semibold text-gray-100">Résumé</h2>
          <div className="space-y-3">
            {chartData.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm text-gray-300">{item.name}</span>
                </div>
                <span className="text-sm font-medium text-gray-100">
                  {(item.value / 100).toLocaleString("fr-FR", {
                    style: "currency",
                    currency: "EUR",
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-8 rounded-2xl border border-gray-800 bg-gray-900 p-6 shadow-lg shadow-black/20">
        <h2 className="mb-4 text-lg font-semibold text-gray-100">Tendance mensuelle</h2>
        <MonthlyTrendChart data={monthlyData} />
      </div>

      <div className="rounded-2xl border border-gray-800 bg-gray-900 p-6 shadow-lg shadow-black/20">
        <h2 className="mb-4 text-lg font-semibold text-gray-100">Transactions récentes</h2>
        <TransactionList transactions={serializedTransactions} />
      </div>
    </DashboardShell>
  );
}
