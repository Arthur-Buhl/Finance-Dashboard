export interface AppCategory {
  slug: string;
  label: string;
  color: string; // Tailwind color for charts
}

// App-level categories displayed in the dashboard
export const APP_CATEGORIES: AppCategory[] = [
  { slug: "income",          label: "Revenus",              color: "#22c55e" },
  { slug: "transfer",        label: "Transferts",           color: "#8b5cf6" },
  { slug: "housing",         label: "Logement",             color: "#ef4444" },
  { slug: "transportation",  label: "Transport",            color: "#f97316" },
  { slug: "food-drink",      label: "Alimentation",         color: "#eab308" },
  { slug: "shopping",        label: "Shopping",             color: "#ec4899" },
  { slug: "entertainment",   label: "Divertissement",       color: "#a855f7" },
  { slug: "health",          label: "Santé",                color: "#14b8a6" },
  { slug: "education",       label: "Éducation",            color: "#06b6d4" },
  { slug: "subscriptions",   label: "Abonnements",          color: "#6366f1" },
  { slug: "travel",          label: "Voyages",              color: "#f43f5e" },
  { slug: "personal-care",   label: "Soins personnels",     color: "#d946ef" },
  { slug: "government",      label: "Taxes & Impôts",       color: "#78716c" },
  { slug: "other",           label: "Autre",                color: "#94a3b8" },
];

// Map Plaid's personal_finance_category.primary → app category slug
const PLAID_TO_APP: Record<string, string> = {
  INCOME:                    "income",
  TRANSFER_IN:               "transfer",
  TRANSFER_OUT:              "transfer",
  LOAN_PAYMENTS:             "housing",
  RENT_AND_UTILITIES:        "housing",
  HOME_IMPROVEMENT:          "housing",
  TRANSPORTATION:            "transportation",
  FOOD_AND_DRINK:            "food-drink",
  GENERAL_MERCHANDISE:       "shopping",
  ENTERTAINMENT:             "entertainment",
  MEDICAL:                   "health",
  EDUCATION:                 "education",
  PERSONAL_CARE:             "personal-care",
  GOVERNMENT_AND_NON_PROFIT: "government",
  TRAVEL:                    "travel",
  GENERAL_SERVICES:          "subscriptions",
  BANK_FEES:                 "other",
  OTHER:                     "other",
};

/**
 * Resolve the display category for a transaction.
 * userCategory (manual override) takes precedence over Plaid data.
 */
export function resolveCategory(
  plaidPrimary: string | null,
  userCategory: string | null
): AppCategory {
  if (userCategory) {
    const found = APP_CATEGORIES.find((c) => c.slug === userCategory);
    if (found) return found;
  }

  if (plaidPrimary) {
    const slug = PLAID_TO_APP[plaidPrimary];
    if (slug) {
      const found = APP_CATEGORIES.find((c) => c.slug === slug);
      if (found) return found;
    }
  }

  return APP_CATEGORIES[APP_CATEGORIES.length - 1]; // "other"
}

/**
 * Format cents to display currency string.
 */
export function formatCents(cents: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}
