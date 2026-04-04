"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();

  return (
    <div className="min-h-screen">
      <nav className="border-b border-gray-800 bg-gray-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="text-lg font-bold text-primary-400">
            Finance Dashboard
          </Link>
          <div className="flex items-center gap-4">
            {session?.user?.name && (
              <span className="text-sm text-gray-400">{session.user.name}</span>
            )}
            <Link
              href="/import"
              className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-gray-100"
            >
              Importer CSV
            </Link>
            <Link
              href="/link"
              className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-1.5 text-sm font-medium text-gray-300 hover:bg-gray-700 hover:text-gray-100"
            >
              + Lier un compte
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="text-sm text-gray-500 hover:text-gray-300"
            >
              Déconnexion
            </button>
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
