"use client";

import { useRouter, usePathname } from "next/navigation";

const PERIODS = [
  { value: "1m", label: "Ce mois" },
  { value: "3m", label: "3 mois" },
  { value: "12m", label: "12 mois" },
];

export function PeriodFilter({ current }: { current: string }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="flex gap-1 rounded-lg bg-gray-800 p-1">
      {PERIODS.map((p) => (
        <button
          key={p.value}
          onClick={() => router.push(`${pathname}?period=${p.value}`)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            current === p.value
              ? "bg-gray-700 text-primary-400 shadow-sm"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
