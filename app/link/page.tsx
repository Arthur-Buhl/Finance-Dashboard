"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { DashboardShell } from "@/components/dashboard-shell";

export default function LinkPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  useEffect(() => {
    if (!session) return;

    async function createLinkToken() {
      const res = await fetch("/api/plaid/link-token", { method: "POST" });
      const data = await res.json();
      if (data.link_token) {
        setLinkToken(data.link_token);
      }
    }

    createLinkToken();
  }, [session]);

  useEffect(() => {
    if (!linkToken) return;

    const script = document.createElement("script");
    script.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, [linkToken]);

  const openPlaidLink = useCallback(() => {
    if (!linkToken) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as unknown as Record<string, any>;
    const handler = w.Plaid
      ? w.Plaid.create({
          token: linkToken,
          onSuccess: async (publicToken: string) => {
            setStatus("loading");
            const res = await fetch("/api/plaid/exchange", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ public_token: publicToken }),
            });

            if (res.ok) {
              setStatus("success");
              setTimeout(() => router.push("/dashboard"), 1500);
            } else {
              setStatus("error");
            }
          },
          onExit: () => {
            // User closed Plaid Link
          },
        })
      : null;

    handler?.open();
  }, [linkToken, router]);

  if (!session) {
    router.push("/");
    return null;
  }

  return (
    <DashboardShell>
      <div className="mx-auto max-w-lg py-12 text-center">
        <h1 className="mb-2 text-2xl font-bold text-gray-100">Connecter un compte bancaire</h1>
        <p className="mb-8 text-gray-400">
          Utilisez Plaid pour lier votre compte en toute sécurité
        </p>

        {status === "success" ? (
          <div className="rounded-lg border border-green-800 bg-green-900/50 p-4 text-green-400">
            Compte connecté avec succès ! Redirection...
          </div>
        ) : status === "error" ? (
          <div className="rounded-lg border border-red-800 bg-red-900/50 p-4 text-red-400">
            Erreur lors de la connexion. Veuillez réessayer.
          </div>
        ) : (
          <button
            onClick={openPlaidLink}
            disabled={!linkToken || status === "loading"}
            className="rounded-lg bg-primary-600 px-6 py-3 font-medium text-white hover:bg-primary-500 disabled:opacity-50"
          >
            {status === "loading"
              ? "Connexion en cours..."
              : !linkToken
                ? "Chargement..."
                : "Connecter avec Plaid"}
          </button>
        )}

        <p className="mt-6 text-xs text-gray-600">
          Environnement sandbox — utilisez user_good / pass_good
        </p>
      </div>
    </DashboardShell>
  );
}
