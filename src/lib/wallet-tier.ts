export type WalletTier = "low" | "warn" | "normal" | "good";

/**
 * Colour band for a balance in whole shillings.
 * 200 and below = low; 201 to 499 = warn; 500 to 1999 = normal; 2000 and above = good.
 *
 * @example
 * walletTier(150);  // 'low'
 * walletTier(2000); // 'good'
 */
export function walletTier(balance: number): WalletTier {
  if (balance <= 200) return "low";
  if (balance < 500) return "warn";
  if (balance < 2000) return "normal";
  return "good";
}
