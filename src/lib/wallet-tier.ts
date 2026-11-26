export type WalletTier = "low" | "warn" | "normal" | "good";

/**
 * Colour band for a balance in whole shillings.
 * Bands: 200 and below = low; 201 to 499 = warn; 500 to 1199 = normal; 1200 and above = good.
 *
 * @example
 * walletTier(150);  // 'low'
 * walletTier(1200); // 'good'
 */
export function walletTier(balance: number): WalletTier {
  if (balance <= 200) return "low";
  if (balance < 500) return "warn";
  if (balance < 1200) return "normal";
  return "good";
}
