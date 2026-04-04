"use client";

import { useState } from "react";
import { resolveCategory, APP_CATEGORIES } from "@/lib/categories";

interface TransactionItem {
  id: string;
  name: string;
  merchantName: string | null;
  amount: number;
  date: string;
  pending: boolean;
  categoryPrimary: string | null;
  userCategory: string | null;
  accountName: string | null;
}

export function TransactionList({ transactions }: { transactions: TransactionItem[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);

  async function handleRecategorize(transactionId: string, userCategory: string) {
    await fetch("/api/transactions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId, userCategory }),
    });
    setEditingId(null);
  }

  if (transactions.length === 0) {
    return (
      <p className="py-8 text-center text-gray-600">
        Aucune transaction pour cette période.
        Ajoutez un compte bancaire pour commencer.
      </p>
    );
  }

  return (
    <div className="divide-y divide-gray-800">
      {transactions.map((txn) => {
        const cat = resolveCategory(txn.categoryPrimary, txn.userCategory);
        const isExpense = txn.amount > 0;

        return (
          <div key={txn.id} className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: cat.color }}
              />
              <div>
                <p className="text-sm font-medium text-gray-200">
                  {txn.merchantName ?? txn.name}
                  {txn.pending && (
                    <span className="ml-2 text-xs text-amber-400">En attente</span>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">
                    {new Date(txn.date).toLocaleDateString("fr-FR")}
                  </span>
                  {editingId === txn.id ? (
                    <select
                      className="rounded border border-gray-600 bg-gray-800 px-1 py-0.5 text-xs text-gray-300"
                      defaultValue={cat.slug}
                      onChange={(e) => handleRecategorize(txn.id, e.target.value)}
                      onBlur={() => setEditingId(null)}
                      autoFocus
                    >
                      {APP_CATEGORIES.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <button
                      onClick={() => setEditingId(txn.id)}
                      className="rounded bg-gray-800 px-1.5 py-0.5 text-xs text-gray-400 hover:bg-gray-700 hover:text-gray-300"
                    >
                      {cat.label}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <span
              className={`text-sm font-medium ${
                isExpense ? "text-gray-200" : "text-green-400"
              }`}
            >
              {isExpense ? "-" : "+"}
              {(Math.abs(txn.amount) / 100).toLocaleString("fr-FR", {
                style: "currency",
                currency: "EUR",
              })}
            </span>
          </div>
        );
      })}
    </div>
  );
}
