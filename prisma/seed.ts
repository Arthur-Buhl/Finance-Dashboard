import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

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
  FOOD_AND_DRINK: ["Carrefour", "Monoprix", "Boulangerie Paul", "McDonald's", "Uber Eats"],
  TRANSPORTATION: ["RATP", "SNCF", "Uber", "Total Energies", "Lime"],
  RENT_AND_UTILITIES: ["Loyer Appartement", "EDF", "Free Mobile", "Bouygues Telecom"],
  ENTERTAINMENT: ["Netflix", "Spotify", "UGC Cinémas", "Steam", "Fnac"],
  GENERAL_MERCHANDISE: ["Amazon", "Zara", "H&M", "Decathlon", "IKEA"],
  PERSONAL_CARE: ["Sephora", "Pharmacie Lafayette"],
  MEDICAL: ["Dr. Martin", "Pharmacie Centrale"],
  TRAVEL: ["Airbnb", "Booking.com", "Air France"],
  INCOME: ["Salaire", "Freelance", "Remboursement"],
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(monthsBack: number): Date {
  const now = new Date();
  const start = new Date(now);
  start.setMonth(now.getMonth() - monthsBack);
  const diff = now.getTime() - start.getTime();
  return new Date(start.getTime() + Math.random() * diff);
}

async function main() {
  // Create or find demo user
  const hashedPassword = await bcrypt.hash("demo123", 12);
  const user = await prisma.user.upsert({
    where: { email: "demo@finance.local" },
    update: { password: hashedPassword },
    create: { email: "demo@finance.local", name: "Utilisateur Démo", password: hashedPassword },
  });

  // Create a demo account
  const account = await prisma.account.upsert({
    where: { plaidAccountId: "seed-account-001" },
    update: {},
    create: {
      userId: user.id,
      plaidAccountId: "seed-account-001",
      plaidItemId: "seed-item-001",
      accessToken: "seed-token-not-real",
      institutionName: "Banque Démo",
      accountName: "Compte Courant",
      accountType: "depository",
      accountSubtype: "checking",
      mask: "1234",
    },
  });

  // Generate ~100 transactions over 3 months
  const transactions = [];
  for (let i = 0; i < 100; i++) {
    const category = CATEGORIES[randomInt(0, CATEGORIES.length - 1)];
    const merchants = MERCHANTS[category];
    const merchant = merchants[randomInt(0, merchants.length - 1)];
    const isIncome = category === "INCOME";

    // Amounts in cents: income 150k-350k cents, expenses 150-15000 cents
    const amount = isIncome
      ? -randomInt(150000, 350000) // negative = income in Plaid
      : randomInt(150, 15000);

    transactions.push({
      accountId: account.id,
      plaidId: `seed-txn-${i.toString().padStart(4, "0")}`,
      amount,
      isoCurrencyCode: "EUR",
      name: merchant,
      merchantName: merchant,
      date: randomDate(3),
      pending: Math.random() < 0.05,
      categoryPrimary: category,
      categoryDetailed: `${category}_OTHER`,
    });
  }

  for (const txn of transactions) {
    await prisma.transaction.upsert({
      where: { plaidId: txn.plaidId },
      update: txn,
      create: txn,
    });
  }

  console.error(`Seeded ${transactions.length} transactions for ${user.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
