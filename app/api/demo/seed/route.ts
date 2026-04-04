import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getRequiredSession } from "@/lib/session";

const CATEGORIES = [
  "FOOD_AND_DRINK",
  "TRANSPORTATION",
  "RENT_AND_UTILITIES",
  "ENTERTAINMENT",
  "GENERAL_MERCHANDISE",
  "PERSONAL_CARE",
  "MEDICAL",
  "TRAVEL",
  "INCOME",
];

const MERCHANTS: Record<string, string[]> = {
  FOOD_AND_DRINK: ["Carrefour", "Monoprix", "Boulangerie Paul", "McDonald's", "Uber Eats", "Picard", "Auchan"],
  TRANSPORTATION: ["RATP", "SNCF", "Uber", "Total Energies", "Lime", "Bolt", "BlaBlaCar"],
  RENT_AND_UTILITIES: ["Loyer Appartement", "EDF", "Free Mobile", "Bouygues Telecom", "Engie", "SFR"],
  ENTERTAINMENT: ["Netflix", "Spotify", "UGC Cinémas", "Steam", "Fnac", "Canal+", "Disney+"],
  GENERAL_MERCHANDISE: ["Amazon", "Zara", "H&M", "Decathlon", "IKEA", "Leroy Merlin", "Darty"],
  PERSONAL_CARE: ["Sephora", "Pharmacie Lafayette", "Yves Rocher"],
  MEDICAL: ["Dr. Martin", "Pharmacie Centrale", "Doctolib"],
  TRAVEL: ["Airbnb", "Booking.com", "Air France", "OUIGO"],
  INCOME: ["Salaire", "Freelance", "Remboursement Sécu", "Virement reçu"],
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(monthsBack: number): Date {
  const now = new Date();
  const start = new Date(now);
  start.setMonth(now.getMonth() - monthsBack);
  return new Date(start.getTime() + Math.random() * (now.getTime() - start.getTime()));
}

export async function POST() {
  try {
    const session = await getRequiredSession();

    // Create a demo account for this user if they don't have one
    const existingAccount = await prisma.account.findFirst({
      where: { userId: session.user.id },
    });

    const account = existingAccount ?? await prisma.account.create({
      data: {
        userId: session.user.id,
        plaidAccountId: `demo-${session.user.id}`,
        plaidItemId: `demo-item-${session.user.id}`,
        accessToken: "demo-not-real",
        institutionName: "Banque Démo",
        accountName: "Compte Courant",
        accountType: "depository",
        accountSubtype: "checking",
        mask: "4242",
      },
    });

    // Check how many transactions already exist
    const existingCount = await prisma.transaction.count({
      where: { accountId: account.id, deletedAt: null },
    });

    if (existingCount >= 100) {
      return NextResponse.json({ message: "Données déjà générées", count: existingCount });
    }

    // Generate 120 transactions over 3 months
    const count = 120;
    for (let i = 0; i < count; i++) {
      const category = CATEGORIES[randomInt(0, CATEGORIES.length - 1)];
      const merchants = MERCHANTS[category];
      const merchant = merchants[randomInt(0, merchants.length - 1)];
      const isIncome = category === "INCOME";

      const amount = isIncome
        ? -randomInt(150000, 350000)
        : randomInt(150, 15000);

      await prisma.transaction.create({
        data: {
          accountId: account.id,
          plaidId: `demo-${session.user.id}-${Date.now()}-${i}`,
          amount,
          isoCurrencyCode: "EUR",
          name: merchant,
          merchantName: merchant,
          date: randomDate(3),
          pending: Math.random() < 0.03,
          categoryPrimary: category,
          categoryDetailed: `${category}_OTHER`,
        },
      });
    }

    return NextResponse.json({ message: "Données générées", count });
  } catch (err) {
    console.error("Demo seed failed:", err);
    return NextResponse.json(
      { error: { code: "SEED_ERROR", message: "Erreur lors de la génération" } },
      { status: 500 }
    );
  }
}
