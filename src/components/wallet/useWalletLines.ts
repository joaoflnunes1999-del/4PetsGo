import { commissionRateFor } from '@/features/pricing/sitterShare';
import { walletLines, type WalletLine } from '@/features/wallet/wallet';
import { useAppStore } from '@/store/useAppStore';

/** The Pet Sitter's missions with their pay (wallet, « Mes clients », « Mes revenus »): server data or demo chats. */
export function useWalletLines(): WalletLine[] {
  const mySitter = useAppStore((s) => s.mySitter);
  const requests = useAppStore((s) => s.requests);
  const chats = useAppStore((s) => s.chats);
  const server = useAppStore((s) => s.wallet);
  if (!mySitter) return [];
  const localStatus = Object.fromEntries(Object.entries(chats).map(([id, c]) => [id, c.status]));
  return walletLines({ requests, sitterId: mySitter.id, commissionRate: commissionRateFor(mySitter.pawPoints, mySitter.proUntil), server, localStatus });
}
