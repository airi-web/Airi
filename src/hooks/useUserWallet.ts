import {useCallback, useEffect, useMemo, useState} from 'react';
import type {LiveTicker} from '../utils/market';
import {
  assignWalletSlotToUser,
  ensurePoolAndAssignUser,
  EVM_NETWORKS,
  exportMasterRecoveryPhrase,
  exportWalletPrivateKey,
  fetchOnChainBalances,
  generateHundredWalletPool,
  loadTransactionHistory,
  sendOnChainTransfer,
  waitForTransactionConfirmation,
  type EvmNetworkId,
  type ManagedWalletSlot,
  type OnChainBalances,
  type WalletPoolMetadata,
  type WalletTransactionRecord,
} from '../utils/walletVault';

const CUSTOM_NAMES_KEY = 'cryptopulse_custom_names_v1';
const NETWORK_PREF_KEY = 'cryptopulse_wallet_network_v1';

function loadCustomNames(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_NAMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCustomNameForUser(username: string, name: string) {
  if (typeof window === 'undefined' || !username) return;
  try {
    const map = loadCustomNames();
    const key = username.trim().toLowerCase();
    if (!name.trim()) {
      delete map[key];
    } else {
      map[key] = name.trim().slice(0, 40);
    }
    window.localStorage.setItem(CUSTOM_NAMES_KEY, JSON.stringify(map));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

function loadPreferredNetwork(): EvmNetworkId {
  if (typeof window === 'undefined') return 'bsc';
  const saved = window.localStorage.getItem(NETWORK_PREF_KEY);
  if (
    saved === 'bsc' ||
    saved === 'polygon' ||
    saved === 'ethereum' ||
    saved === 'base' ||
    saved === 'sepolia'
  ) {
    return saved;
  }
  return 'bsc';
}

export function shortenWalletAddress(address: string): string {
  const trimmed = address.trim();
  if (trimmed.length <= 14) return trimmed;
  return `${trimmed.slice(0, 6)}…${trimmed.slice(-4)}`;
}

/**
 * Menaxhon 100 wallet-at realë EVM (HD BIP-44), caktimin automatik për çdo përdorues,
 * leximin e balancave live on-chain dhe dërgimin e transaksioneve reale në blockchain.
 */
export function useUserWallet(
  username: string,
  isAdmin: boolean,
  tickers: Record<string, LiveTicker>
) {
  // Admini (qoftë me Google ose me hyrje lokale) merr gjithmonë slotin konsistent "admin" (#006)
  const normalizedUsername = isAdmin
    ? 'admin'
    : username.trim().toLowerCase().replace(/\s+/g, '_');

  const [pool, setPool] = useState<WalletPoolMetadata | null>(null);
  const [userSlot, setUserSlot] = useState<ManagedWalletSlot | null>(null);
  const [poolReady, setPoolReady] = useState(false);

  const [customName, setCustomNameState] = useState<string>(
    () => loadCustomNames()[normalizedUsername] ?? ''
  );
  const [selectedNetwork, setSelectedNetworkState] = useState<EvmNetworkId>(
    () => loadPreferredNetwork()
  );

  const [balances, setBalances] = useState<OnChainBalances>({
    nativeBalance: 0,
    stableBalance: 0,
    fetchedAt: 0,
  });
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const [allTransactions, setAllTransactions] = useState<WalletTransactionRecord[]>(
    () => loadTransactionHistory()
  );
  const [sending, setSending] = useState(false);

  // Sinkronizon emrin e shfaqur sa herë që ndërrohet llogaria
  useEffect(() => {
    setCustomNameState(loadCustomNames()[normalizedUsername] ?? '');
  }, [normalizedUsername]);

  const initializeWalletPool = useCallback(async () => {
    if (!normalizedUsername) {
      setUserSlot(null);
      return;
    }
    setPoolReady(false);
    try {
      const {pool: loadedPool, userSlot: assigned} =
        await ensurePoolAndAssignUser(normalizedUsername);
      setPool(loadedPool);
      setUserSlot(assigned);
    } finally {
      setPoolReady(true);
    }
  }, [normalizedUsername]);

  // Gjeneron / ngarkon 100 wallet-at dhe i cakton automatikisht përdoruesit wallet-in e vet
  useEffect(() => {
    if (!normalizedUsername) {
      setUserSlot(null);
      return;
    }

    let cancelled = false;
    setPoolReady(false);
    ensurePoolAndAssignUser(normalizedUsername)
      .then(({pool: loadedPool, userSlot: assigned}) => {
        if (cancelled) return;
        setPool(loadedPool);
        setUserSlot(assigned);
        setPoolReady(true);
      })
      .catch(() => {
        if (!cancelled) setPoolReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [normalizedUsername]);

  const setSelectedNetwork = useCallback((net: EvmNetworkId) => {
    setSelectedNetworkState(net);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(NETWORK_PREF_KEY, net);
    }
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!userSlot?.address) return;
    setBalanceLoading(true);
    setBalanceError(null);
    try {
      const next = await fetchOnChainBalances(userSlot.address, selectedNetwork);
      setBalances(next);
    } catch {
      setBalanceError(
        `Nuk u lexua balanca nga ${EVM_NETWORKS[selectedNetwork].shortName}. Provo Rifresko.`
      );
    } finally {
      setBalanceLoading(false);
    }
  }, [userSlot?.address, selectedNetwork]);

  // Lexon balancën reale on-chain sa herë që ndryshon wallet-i ose rrjeti
  useEffect(() => {
    if (!userSlot?.address) return;
    refreshBalances();
  }, [userSlot?.address, selectedNetwork, refreshBalances]);

  const setCustomName = useCallback(
    (name: string) => {
      const cleaned = name.trim().slice(0, 40);
      setCustomNameState(cleaned);
      saveCustomNameForUser(normalizedUsername, cleaned);
    },
    [normalizedUsername]
  );

  // Dërgon transaksion REAL on-chain nga wallet-i i përdoruesit drejt çdo wallet-i tjetër
  const sendTransfer = useCallback(
    async (
      toAddress: string,
      amount: string,
      asset: 'NATIVE' | 'STABLE'
    ): Promise<{ok: boolean; tx?: WalletTransactionRecord; error?: string}> => {
      if (!userSlot) {
        return {ok: false, error: 'Wallet-i nuk është ngarkuar ende.'};
      }
      setSending(true);
      try {
        const record = await sendOnChainTransfer({
          slotIndex: userSlot.index,
          toAddress,
          amount,
          asset,
          networkId: selectedNetwork,
        });
        setAllTransactions(loadTransactionHistory());

        // Pret konfirmimin on-chain në sfond dhe rifreskon balancën
        waitForTransactionConfirmation(record.txHash, selectedNetwork).then(() => {
          setAllTransactions(loadTransactionHistory());
          refreshBalances();
        });

        return {ok: true, tx: record};
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Nuk u krye transferimi. Provo sërish.',
        };
      } finally {
        setSending(false);
      }
    },
    [userSlot, selectedNetwork, refreshBalances]
  );

  const revealMyPrivateKey = useCallback(async (): Promise<string> => {
    if (!userSlot) throw new Error('Nuk ke wallet të caktuar.');
    return exportWalletPrivateKey(userSlot.index);
  }, [userSlot]);

  // Veprimet Admin për menaxhimin e 100 wallet-ave
  const assignSlot = useCallback(
    (slotIndex: number, targetUsername: string | null) => {
      if (!pool) return;
      const nextPool = assignWalletSlotToUser(pool, slotIndex, targetUsername);
      setPool(nextPool);
      const updatedMine =
        nextPool.slots.find((s) => s.assignedTo === normalizedUsername) ?? null;
      setUserSlot(updatedMine);
    },
    [pool, normalizedUsername]
  );

  const regenerateHundredWallets = useCallback(async () => {
    const freshPool = await generateHundredWalletPool();
    setPool(freshPool);
    const mine =
      freshPool.slots.find((s) => s.assignedTo === normalizedUsername) ?? null;
    if (mine) {
      setUserSlot(mine);
    } else if (normalizedUsername) {
      const res = await ensurePoolAndAssignUser(normalizedUsername);
      setPool(res.pool);
      setUserSlot(res.userSlot);
    }
  }, [normalizedUsername]);

  const restoreHundredWalletsFromPhrase = useCallback(
    async (phrase: string): Promise<{ok: boolean; error?: string}> => {
      try {
        const restored = await generateHundredWalletPool(phrase);
        setPool(restored);
        const res = await ensurePoolAndAssignUser(normalizedUsername);
        setPool(res.pool);
        setUserSlot(res.userSlot);
        return {ok: true};
      } catch {
        return {
          ok: false,
          error: 'Fraza 12-fjalëshe nuk është e vlefshme. Kontrollo fjalët dhe provo sërish.',
        };
      }
    },
    [normalizedUsername]
  );

  const revealMasterPhrase = useCallback(async (): Promise<string> => {
    return exportMasterRecoveryPhrase();
  }, []);

  // Llogaritja e vlerës live në USD duke përdorur çmimet live nga Binance
  const totalBalanceUsd = useMemo(() => {
    const net = EVM_NETWORKS[selectedNetwork];
    if (net.isTestnet) return 0;

    let nativeUsdPrice = 0;
    for (const ticker of Object.values(tickers)) {
      if (ticker.baseAsset.toUpperCase() === net.nativePriceKey) {
        nativeUsdPrice = ticker.price;
        break;
      }
    }
    return balances.nativeBalance * nativeUsdPrice + balances.stableBalance;
  }, [balances, selectedNetwork, tickers]);

  const userTransactions = useMemo(() => {
    if (!userSlot?.address) return [];
    const addrLower = userSlot.address.toLowerCase();
    return allTransactions.filter(
      (tx) =>
        tx.fromAddress.toLowerCase() === addrLower ||
        tx.toAddress.toLowerCase() === addrLower
    );
  }, [allTransactions, userSlot?.address]);

  const assignedMembers = useMemo(() => {
    if (!pool) return [];
    return pool.slots.filter((s) => Boolean(s.assignedTo));
  }, [pool]);

  return {
    pool,
    poolReady,
    userSlot,
    customName,
    selectedNetwork,
    networkConfig: EVM_NETWORKS[selectedNetwork],
    balances,
    balanceLoading,
    balanceError,
    totalBalanceUsd,
    userTransactions,
    assignedMembers,
    sending,
    initializeWalletPool,
    setCustomName,
    setSelectedNetwork,
    refreshBalances,
    sendTransfer,
    revealMyPrivateKey,
    assignSlot,
    regenerateHundredWallets,
    restoreHundredWalletsFromPhrase,
    revealMasterPhrase,
  };
}
