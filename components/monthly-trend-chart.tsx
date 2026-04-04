"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface MonthlyData {
  month: string;
  spending: number;
  income: number;
}

export function MonthlyTrendChart({ data }: { data: MonthlyData[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-600">
        Pas assez de données
      </div>
    );
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#9ca3af" }} axisLine={{ stroke: "#374151" }} tickLine={false} />
          <YAxis
            tick={{ fontSize: 12, fill: "#9ca3af" }}
            axisLine={{ stroke: "#374151" }}
            tickLine={false}
            tickFormatter={(v: number) =>
              `${(v / 100).toLocaleString("fr-FR")}€`
            }
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1f2937",
              border: "1px solid #374151",
              borderRadius: "8px",
              color: "#f3f4f6",
            }}
            formatter={(value: number, name: string) => [
              (value / 100).toLocaleString("fr-FR", {
                style: "currency",
                currency: "EUR",
              }),
              name === "spending" ? "Dépenses" : "Revenus",
            ]}
          />
          <Bar dataKey="spending" fill="#ef4444" radius={[4, 4, 0, 0]} name="spending" />
          <Bar dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} name="income" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
