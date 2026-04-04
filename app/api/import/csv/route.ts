import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getRequiredSession } from "@/lib/session";

const importSchema = z.object({
  bankName: z.string().min(1),
  accountLabel: z.string().min(1),
  transactions: z.array(
    z.object({
      date: z.string(),
      description: z.string(),
      amount: z.number(),
      category: z.string().optional(),
    })
  ),
});

// Auto-categorize based on merchant keywords
const KEYWORD_CATEGORIES: Record<string, string[]> = {
  FOOD_AND_DRINK: [
    "carrefour", "monoprix", "auchan", "lidl", "leclerc", "intermarche",
    "picard", "franprix", "casino", "uber eat", "deliveroo", "just eat",
    "mcdo", "mcdonald", "burger", "sushi", "pizza", "boulangerie",
    "restaurant", "café", "bar", "bistro",
  ],
  TRANSPORTATION: [
    "ratp", "sncf", "navigo", "uber", "bolt", "lime", "tier",
    "total", "shell", "bp ", "essence", "parking", "autoroute",
    "blablacar", "taxi", "velib",
  ],
  RENT_AND_UTILITIES: [
    "loyer", "edf", "engie", "veolia", "free mobile", "orange", "sfr",
    "bouygues", "eau", "electricite", "gaz", "assurance habitation",
    "syndic", "charges",
  ],
  ENTERTAINMENT: [
    "netflix", "spotify", "disney", "canal+", "amazon prime",
    "steam", "playstation", "xbox", "cinema", "ugc", "fnac",
    "cultura", "concert", "spectacle",
  ],
  GENERAL_MERCHANDISE: [
    "amazon", "zara", "h&m", "decathlon", "ikea", "leroy merlin",
    "darty", "boulanger", "cdiscount", "aliexpress", "shein",
    "uniqlo", "kiabi", "action",
  ],
  PERSONAL_CARE: [
    "sephora", "yves rocher", "nocibe", "pharmacie", "coiffeur",
    "coiffure", "beaute", "beauty",
  ],
  MEDICAL: [
    "medecin", "docteur", "dr ", "hopital", "clinique", "dentiste",
    "ophtalmo", "kiné", "labo", "analyse", "doctolib", "ameli",
  ],
  TRAVEL: [
    "airbnb", "booking", "air france", "easyjet", "ryanair",
    "hotel", "voyage", "ouigo", "thalys",
  ],
  GENERAL_SERVICES: [
    "abonnement", "adhesion", "cotisation", "mensualite",
  ],
  INCOME: [
    "salaire", "virement recu", "remboursement", "caf ", "pole emploi",
    "indemnite", "prime",
  ],
  BANK_FEES: [
    "frais bancaire", "agios", "commission", "cotisation carte",
  ],
  GOVERNMENT_AND_NON_PROFIT: [
    "impot", "taxe", "tresor public", "amende", "dgfip",
  ],
};

function autoCategory(description: string): string | null {
  const lower = description.toLowerCase();
  for (const [category, keywords] of Object.entries(KEYWORD_CATEGORIES)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return category;
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getRequiredSession();
    const body = await req.json();
    const { bankName, accountLabel, transactions } = importSchema.parse(body);

    // Find or create an account for this import
    const accountKey = `import-${session.user.id}-${bankName.toLowerCase().replace(/\s+/g, "-")}`;
    const account = await prisma.account.upsert({
      where: { plaidAccountId: accountKey },
      update: { accountName: accountLabel },
      create: {
        userId: session.user.id,
        plaidAccountId: accountKey,
        plaidItemId: `import-item-${session.user.id}`,
        accessToken: "csv-import-no-token",
        institutionName: bankName,
        accountName: accountLabel,
        accountType: "depository",
        accountSubtype: "checking",
      },
    });

    let imported = 0;
    let skipped = 0;

    for (const txn of transactions) {
      // Amount in cents — CSV amounts are in euros
      const amountCents = Math.round(txn.amount * 100);

      // Generate a stable ID to avoid duplicates on re-import
      const plaidId = `csv-${accountKey}-${txn.date}-${txn.description.slice(0, 30)}-${amountCents}`;

      const existing = await prisma.transaction.findUnique({
        where: { plaidId },
      });

      if (existing) {
        skipped++;
        continue;
      }

      const category = txn.category || autoCategory(txn.description);

      await prisma.transaction.create({
        data: {
          accountId: account.id,
          plaidId,
          amount: amountCents,
          isoCurrencyCode: "EUR",
          name: txn.description,
          merchantName: txn.description,
          date: new Date(txn.date),
          pending: false,
          categoryPrimary: category,
          categoryDetailed: category ? `${category}_OTHER` : null,
        },
      });
      imported++;
    }

    return NextResponse.json({ imported, skipped, total: transactions.length });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: err.errors[0].message } },
        { status: 400 }
      );
    }
    console.error("CSV import failed:", err);
    return NextResponse.json(
      { error: { code: "IMPORT_ERROR", message: "Erreur lors de l'import" } },
      { status: 500 }
    );
  }
}
