import { E } from "../lib/errors";
import { walletTier } from "../lib/wallet-tier";
import { walletsRepo } from "../repositories/wallets.repo";

export async function getWallet(studentId: number) {
  const row = await walletsRepo.summaryFor(studentId);
  if (!row) throw E.notFound("Wallet");

  return {
    balance: row.balance,
    tier: walletTier(row.balance),
    totalLoaded: row.totalLoaded,
    mealsSpent: row.mealsSpent,
  };
}
