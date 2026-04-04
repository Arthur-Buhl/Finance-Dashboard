"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, useCallback } from "react";
import * as XLSX from "xlsx";
import { DashboardShell } from "@/components/dashboard-shell";

interface ParsedTransaction {
  date: string;
  description: string;
  amount: number;
}

function parseDateFR(raw: string | number): string {
  if (typeof raw === "number") {
    // Excel serial date
    const date = XLSX.SSF.parse_date_code(raw);
    const y = date.y;
    const m = String(date.m).padStart(2, "0");
    const d = String(date.d).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(raw).trim();
  const match = str.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    const year = match[3].length === 2 ? `20${match[3]}` : match[3];
    return `${year}-${month}-${day}`;
  }
  if (/\d{4}-\d{2}-\d{2}/.test(str)) return str;
  return str;
}

function parseAmount(raw: string | number): number {
  if (typeof raw === "number") return raw;
  let cleaned = String(raw).trim().replace(/\s/g, "").replace(/€/g, "");
  if (cleaned.includes(",") && !cleaned.includes(".")) {
    cleaned = cleaned.replace(",", ".");
  }
  return parseFloat(cleaned);
}

function parseSheet(sheet: XLSX.WorkSheet): ParsedTransaction[] {
  const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(sheet, {
    header: 1,
    raw: true,
    defval: "",
  }) as (string | number)[][];

  if (rows.length < 2) return [];

  // Find header row (first row with >= 3 non-empty cells)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const nonEmpty = rows[i].filter((c) => String(c).trim() !== "").length;
    if (nonEmpty >= 3) { headerIdx = i; break; }
  }

  const headers = rows[headerIdx].map((h) => String(h).trim().toLowerCase());

  let dateIdx = -1, descIdx = -1, amountIdx = -1, debitIdx = -1, creditIdx = -1;

  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    if (dateIdx === -1 && /date|dateop/.test(h)) dateIdx = i;
    if (descIdx === -1 && /lib|label|description|objet|intitulé|intitule|motif|opération|operation/.test(h)) descIdx = i;
    if (amountIdx === -1 && /^montant$|^amount$|^valeur$/.test(h)) amountIdx = i;
    if (debitIdx === -1 && /debit|débit/.test(h)) debitIdx = i;
    if (creditIdx === -1 && /credit|crédit/.test(h)) creditIdx = i;
  }

  // Fallbacks
  if (dateIdx === -1) dateIdx = 0;
  if (descIdx === -1) descIdx = 1;
  if (amountIdx === -1 && debitIdx === -1) amountIdx = 2;

  const transactions: ParsedTransaction[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    const dateRaw = row[dateIdx] ?? "";
    const desc = String(row[descIdx] ?? "").trim();
    if (!dateRaw || !desc) continue;

    let amount: number;

    if (debitIdx !== -1 && creditIdx !== -1) {
      const debit = row[debitIdx] !== "" ? Math.abs(parseAmount(row[debitIdx] as string)) : 0;
      const credit = row[creditIdx] !== "" ? Math.abs(parseAmount(row[creditIdx] as string)) : 0;
      amount = debit - credit;
    } else if (amountIdx !== -1) {
      const raw = parseAmount(row[amountIdx] as string);
      // French banks: negative = debit (expense). We invert to match Plaid (positive = expense).
      amount = -raw;
    } else {
      continue;
    }

    if (isNaN(amount)) continue;

    transactions.push({
      date: parseDateFR(dateRaw as string | number),
      description: desc,
      amount,
    });
  }

  return transactions;
}

export default function ImportPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [bankName, setBankName] = useState("");
  const [accountLabel, setAccountLabel] = useState("Compte Courant");
  const [parsed, setParsed] = useState<ParsedTransaction[]>([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [error, setError] = useState("");

  const handleFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setError("");
    setResult(null);
    setParsed([]);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array", cellDates: false });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const txns = parseSheet(firstSheet);

        if (txns.length === 0) {
          setError("Aucune transaction détectée. Vérifiez que le fichier contient bien date, libellé et montant.");
          return;
        }
        setParsed(txns);
      } catch {
        setError("Impossible de lire ce fichier. Essayez de l'enregistrer en .xlsx depuis Excel.");
      }
    };
    reader.readAsArrayBuffer(file);
  }, []);

  async function handleImport() {
    if (parsed.length === 0) return;
    setImporting(true);
    setError("");

    const res = await fetch("/api/import/csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bankName: bankName || "Ma Banque",
        accountLabel,
        transactions: parsed,
      }),
    });

    const data = await res.json();
    setImporting(false);

    if (!res.ok) {
      setError(data.error?.message ?? "Erreur lors de l'import");
      return;
    }
    setResult(data);
  }

  if (!session) {
    router.push("/");
    return null;
  }

  return (
    <DashboardShell>
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-2 text-2xl font-bold text-gray-100">Importer des transactions</h1>
        <p className="mb-8 text-gray-400">
          Exportez vos transactions depuis votre espace bancaire en ligne (.xlsx, .xls ou .csv) puis importez-les ici.
        </p>

        {/* Step 1: Bank info */}
        <div className="mb-6 rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
            1. Informations du compte
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm text-gray-400">Banque</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Ex: Boursorama, BNP..."
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-gray-100 placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-400">Nom du compte</label>
              <input
                type="text"
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                placeholder="Compte Courant"
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-gray-100 placeholder-gray-500 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
          </div>
        </div>

        {/* Step 2: File */}
        <div className="mb-6 rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
            2. Fichier
          </h2>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-700 py-12 hover:border-gray-600 hover:bg-gray-800/50">
            <svg className="mb-3 h-10 w-10 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            {fileName ? (
              <>
                <span className="text-sm font-medium text-primary-400">{fileName}</span>
                <span className="mt-1 text-xs text-gray-500">Cliquez pour changer</span>
              </>
            ) : (
              <>
                <span className="text-sm font-medium text-gray-300">Cliquez pour sélectionner</span>
                <span className="mt-1 text-xs text-gray-500">.xlsx, .xls ou .csv</span>
              </>
            )}
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFile}
              className="hidden"
            />
          </label>
        </div>

        {/* Preview */}
        {parsed.length > 0 && !result && (
          <div className="mb-6 rounded-2xl border border-gray-800 bg-gray-900 p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-400">
              3. Aperçu — {parsed.length} transactions détectées
            </h2>
            <div className="max-h-80 overflow-auto rounded-lg border border-gray-800">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-900">
                  <tr className="border-b border-gray-800 text-left text-gray-500">
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Description</th>
                    <th className="px-4 py-2 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/50">
                  {parsed.slice(0, 30).map((txn, i) => (
                    <tr key={i} className="hover:bg-gray-800/30">
                      <td className="px-4 py-2 text-gray-400 whitespace-nowrap">
                        {new Date(txn.date).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="px-4 py-2 text-gray-200 max-w-xs truncate">{txn.description}</td>
                      <td className={`px-4 py-2 text-right font-medium whitespace-nowrap ${txn.amount > 0 ? "text-gray-200" : "text-green-400"}`}>
                        {txn.amount > 0 ? "-" : "+"}
                        {Math.abs(txn.amount).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsed.length > 30 && (
                <p className="py-2 text-center text-xs text-gray-500">
                  ... et {parsed.length - 30} autres transactions
                </p>
              )}
            </div>

            <button
              onClick={handleImport}
              disabled={importing}
              className="mt-6 w-full rounded-lg bg-primary-600 px-6 py-3 font-medium text-white hover:bg-primary-500 disabled:opacity-50"
            >
              {importing ? "Import en cours..." : `Importer ${parsed.length} transactions`}
            </button>
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="mb-6 rounded-xl border border-green-800 bg-green-900/20 p-5">
            <p className="text-lg font-semibold text-green-400">
              {result.imported} transactions importées !
            </p>
            {result.skipped > 0 && (
              <p className="mt-1 text-sm text-gray-400">{result.skipped} doublons ignorés</p>
            )}
            <button
              onClick={() => router.push("/dashboard")}
              className="mt-4 rounded-lg bg-primary-600 px-5 py-2 text-sm font-medium text-white hover:bg-primary-500"
            >
              Voir le dashboard →
            </button>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-800 bg-red-900/20 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Help */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-400">
            Comment exporter depuis ma banque ?
          </h2>
          <ul className="space-y-2 text-sm text-gray-400">
            <li><strong className="text-gray-300">Boursorama :</strong> Compte → Historique → Exporter</li>
            <li><strong className="text-gray-300">Crédit Agricole :</strong> Mes comptes → Télécharger → Excel</li>
            <li><strong className="text-gray-300">BNP Paribas :</strong> Mes comptes → Télécharger → Excel/CSV</li>
            <li><strong className="text-gray-300">Société Générale :</strong> Historique → Exporter</li>
            <li><strong className="text-gray-300">La Banque Postale :</strong> Relevés → Export</li>
            <li><strong className="text-gray-300">Revolut :</strong> Profil → Relevés → Excel</li>
            <li><strong className="text-gray-300">N26 :</strong> Accueil → Télécharger l&apos;historique</li>
            <li><strong className="text-gray-300">Crédit Mutuel :</strong> Mes comptes → Exporter</li>
          </ul>
          <p className="mt-4 text-xs text-gray-600">
            Si tu as uniquement des PDF, ouvre-les dans Excel → Fichier → Enregistrer sous → .xlsx
          </p>
        </div>
      </div>
    </DashboardShell>
  );
}
