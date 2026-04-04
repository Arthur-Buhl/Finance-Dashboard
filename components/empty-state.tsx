"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function EmptyState() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSeedDemo() {
    setLoading(true);
    await fetch("/api/demo/seed", { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gray-800">
          <svg
            className="h-10 w-10 text-gray-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
            />
          </svg>
        </div>
        <h2 className="mb-2 text-xl font-bold text-gray-100">
          Bienvenue sur votre dashboard
        </h2>
        <p className="mb-8 text-gray-400">
          Aucune transaction pour le moment. Connectez un compte bancaire via Plaid ou générez des données de démonstration.
        </p>
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={handleSeedDemo}
            disabled={loading}
            className="w-64 rounded-lg bg-primary-600 px-6 py-3 font-medium text-white hover:bg-primary-500 disabled:opacity-50"
          >
            {loading ? "Génération en cours..." : "Générer des données de test"}
          </button>
          <a
            href="/link"
            className="w-64 rounded-lg border border-gray-700 bg-gray-800 px-6 py-3 text-center font-medium text-gray-300 hover:bg-gray-700"
          >
            Connecter un compte bancaire
          </a>
        </div>
      </div>
    </div>
  );
}
