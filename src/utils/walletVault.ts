import {
  Contract,
  formatEther,
  formatUnits,
  HDNodeWallet,
  isAddress,
  JsonRpcProvider,
  parseEther,
  parseUnits,
} from 'ethers';

export const WALLET_POOL_SIZE = 100;

export type EvmNetworkId = 'bsc' | 'polygon' | 'ethereum' | 'base' | 'sepolia';

export interface EvmNetworkConfig {
  id: EvmNetworkId;
  name: string;
  shortName: string;
  chainId: number;
  nativeSymbol: string;
  nativePriceKey: string;
  rpcUrl: string;
  explorerUrl: string;
  isTestnet: boolean;
  stableSymbol?: 'USDT' | 'USDC';
  stableContract?: string;
  stableDecimals?: number;
}

export const EVM_NETWORKS: Record<EvmNetworkId, EvmNetworkConfig> = {
  bsc: {
    id: 'bsc',
    name: 'BNB Smart Chain',
    shortName: 'BSC',
    chainId: 56,
    nativeSymbol: 'BNB',
    nativePriceKey: 'BNB',
    rpcUrl: 'https://bsc-rpc.publicnode.com',
    explorerUrl: 'https://bscscan.com',
    isTestnet: false,
    stableSymbol: 'USDT',
    stableContract: '0x55d398326f99059fF775485246999027B3197955',
    stableDecimals: 18,
  },
  polygon: {
    id: 'polygon',
    name: 'Polygon PoS',
    shortName: 'Polygon',
    chainId: 137,
    nativeSymbol: 'POL',
    nativePriceKey: 'POL',
    rpcUrl: 'https://polygon-bor-rpc.publicnode.com',
    explorerUrl: 'https://polygonscan.com',
    isTestnet: false,
    stableSymbol: 'USDT',
    stableContract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    stableDecimals: 6,
  },
  ethereum: {
    id: 'ethereum',
    name: 'Ethereum Mainnet',
    shortName: 'ETH',
    chainId: 1,
    nativeSymbol: 'ETH',
    nativePriceKey: 'ETH',
    rpcUrl: 'https://ethereum-rpc.publicnode.com',
    explorerUrl: 'https://etherscan.io',
    isTestnet: false,
    stableSymbol: 'USDT',
    stableContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    stableDecimals: 6,
  },
  base: {
    id: 'base',
    name: 'Base Mainnet',
    shortName: 'Base',
    chainId: 8453,
    nativeSymbol: 'ETH',
    nativePriceKey: 'ETH',
    rpcUrl: 'https://base-rpc.publicnode.com',
    explorerUrl: 'https://basescan.org',
    isTestnet: false,
    stableSymbol: 'USDC',
    stableContract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    stableDecimals: 6,
  },
  sepolia: {
    id: 'sepolia',
    name: 'Sepolia Testnet (Test Falas)',
    shortName: 'Sepolia',
    chainId: 11155111,
    nativeSymbol: 'ETH',
    nativePriceKey: 'ETH',
    rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
    explorerUrl: 'https://sepolia.etherscan.io',
    isTestnet: true,
  },
};

export const EVM_NETWORK_LIST: EvmNetworkConfig[] = [
  EVM_NETWORKS.bsc,
  EVM_NETWORKS.polygon,
  EVM_NETWORKS.ethereum,
  EVM_NETWORKS.base,
  EVM_NETWORKS.sepolia,
];

export interface ManagedWalletSlot {
  index: number; // 0..99
  slotNumber: string; // "#001".."#100"
  address: string; // Checksummed 0x...
  assignedTo: string | null; // username i normalizuar
  assignedAt: string | null;
}

export interface WalletPoolMetadata {
  version: 1;
  createdAt: string;
  slots: ManagedWalletSlot[];
}

export interface OnChainBalances {
  nativeBalance: number;
  stableBalance: number;
  fetchedAt: number;
}

export interface WalletTransactionRecord {
  id: string;
  txHash: string;
  networkId: EvmNetworkId;
  fromAddress: string;
  toAddress: string;
  amount: string;
  symbol: string;
  status: 'pending' | 'confirmed' | 'failed';
  createdAt: string;
  explorerUrl: string;
}

const POOL_STORAGE_KEY = 'cryptopulse_hd_pool_v1';
const ENCRYPTED_SEED_KEY = 'cryptopulse_hd_vault_cipher_v1';
const TX_HISTORY_KEY = 'cryptopulse_wallet_txs_v1';
const WALLET_PRESET_CLEANUP_KEY = 'cryptopulse_wallet_preset_cleanup_v1';
const REMOVED_LEGACY_WALLET_USERS = new Set(['airi', 'sayko', 'kz', 'pz', 'pa']);

const IDB_NAME = 'cryptopulse_vault_keystore_v1';
const IDB_STORE = 'keys';
const IDB_KEY_ID = 'master_aes_key';

const ERC20_MINIMAL_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)',
];

// Mbajtje në memorie e frazës së dekriptuar (nuk shkruhet kurrë plaintext në localStorage)
let sessionMnemonicCache: string | null = null;

function formatSlotNumber(index: number): string {
  return `#${String(index + 1).padStart(3, '0')}`;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeystoreDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getOrCreateDeviceAesKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle || !window.indexedDB) {
    return null;
  }
  try {
    const db = await openKeystoreDb();
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY_ID);
      req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
      req.onerror = () => reject(req.error);
    });

    if (existing) {
      db.close();
      return existing;
    }

    // Çelës AES-256-GCM jo-ekstraktueshëm që rri vetëm në keystore-in e shfletuesit
    const generated = await window.crypto.subtle.generateKey(
      {name: 'AES-GCM', length: 256},
      false,
      ['encrypt', 'decrypt']
    );

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(generated, IDB_KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    db.close();
    return generated;
  } catch {
    return null;
  }
}

async function deriveDeviceFallbackKey(salt: Uint8Array): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  const originSeed = `${window.location.origin}|cryptopulse_vault_v1`;
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(originSeed),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    {name: 'AES-GCM', length: 256},
    false,
    ['encrypt', 'decrypt']
  );
}

async function saveEncryptedMnemonic(phrase: string): Promise<void> {
  sessionMnemonicCache = phrase;
  if (typeof window === 'undefined') return;

  const encoded = new TextEncoder().encode(phrase);

  // 1. Provo çelësin jo-ekstraktueshëm AES-256-GCM në IndexedDB
  try {
    const idbKey = await getOrCreateDeviceAesKey();
    if (idbKey && window.crypto?.subtle) {
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const cipherBuffer = await window.crypto.subtle.encrypt(
        {name: 'AES-GCM', iv},
        idbKey,
        encoded
      );
      window.localStorage.setItem(
        ENCRYPTED_SEED_KEY,
        JSON.stringify({
          v: 1,
          mode: 'idb',
          iv: toBase64(iv),
          ct: toBase64(new Uint8Array(cipherBuffer)),
        })
      );
      return;
    }
  } catch {
    // Fallback më poshtë për iOS Safari / iframe ku IndexedDB CryptoKey bllokohet
  }

  // 2. Fallback i sigurt AES-256-GCM me salt të rastësishëm (funksionon në çdo Safari / iframe)
  try {
    if (window.crypto?.subtle) {
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const fallbackKey = await deriveDeviceFallbackKey(salt);
      if (fallbackKey) {
        const cipherBuffer = await window.crypto.subtle.encrypt(
          {name: 'AES-GCM', iv},
          fallbackKey,
          encoded
        );
        window.localStorage.setItem(
          ENCRYPTED_SEED_KEY,
          JSON.stringify({
            v: 2,
            mode: 'pbkdf2',
            salt: toBase64(salt),
            iv: toBase64(iv),
            ct: toBase64(new Uint8Array(cipherBuffer)),
          })
        );
      }
    }
  } catch {
    // Mbetet në memorie për sesionin aktual
  }
}

async function loadDecryptedMnemonic(): Promise<string | null> {
  if (sessionMnemonicCache) return sessionMnemonicCache;
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(ENCRYPTED_SEED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      v?: number;
      mode?: string;
      salt?: string;
      iv?: string;
      ct?: string;
    };
    if (!parsed.iv || !parsed.ct || !window.crypto?.subtle) return null;

    const iv = fromBase64(parsed.iv);
    const ct = fromBase64(parsed.ct);

    if (parsed.mode === 'pbkdf2' && parsed.salt) {
      const salt = fromBase64(parsed.salt);
      const fallbackKey = await deriveDeviceFallbackKey(salt);
      if (!fallbackKey) return null;
      const plainBuffer = await window.crypto.subtle.decrypt(
        {name: 'AES-GCM', iv: iv.buffer as ArrayBuffer},
        fallbackKey,
        ct.buffer as ArrayBuffer
      );
      const phrase = new TextDecoder().decode(plainBuffer);
      sessionMnemonicCache = phrase;
      return phrase;
    }

    const idbKey = await getOrCreateDeviceAesKey();
    if (!idbKey) return null;
    const plainBuffer = await window.crypto.subtle.decrypt(
      {name: 'AES-GCM', iv: iv.buffer as ArrayBuffer},
      idbKey,
      ct.buffer as ArrayBuffer
    );

    const phrase = new TextDecoder().decode(plainBuffer);
    sessionMnemonicCache = phrase;
    return phrase;
  } catch {
    return null;
  }
}

export function loadWalletPool(): WalletPoolMetadata | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(POOL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WalletPoolMetadata>;
    if (!Array.isArray(parsed.slots) || parsed.slots.length !== WALLET_POOL_SIZE) {
      return null;
    }
    return {
      version: 1,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      slots: parsed.slots,
    };
  } catch {
    return null;
  }
}

export function saveWalletPool(pool: WalletPoolMetadata): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(pool));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

/**
 * Gjeneron 100 wallet-a realë EVM (BIP-39 / BIP-44 m/44'/60'/0'/0/0..99),
 * i ruan adresat publike në pool dhe enkripton frazën master me AES-256-GCM.
 */
export async function generateHundredWalletPool(
  existingPhrase?: string
): Promise<WalletPoolMetadata> {
  const phrase = existingPhrase
    ? existingPhrase.trim()
    : HDNodeWallet.createRandom().mnemonic?.phrase;

  if (!phrase) {
    throw new Error('Nuk u arrit gjenerimi i frazës kriptografike.');
  }

  const masterNode = HDNodeWallet.fromPhrase(phrase, undefined, "m/44'/60'/0'/0");
  const now = new Date().toISOString();

  // Cakton automatikisht vetëm Adminin te #001; #002-#100 mbeten të lirë (99 wallet-a)
  const presetAssignments = ['admin'];

  const slots: ManagedWalletSlot[] = [];
  for (let i = 0; i < WALLET_POOL_SIZE; i++) {
    const child = masterNode.deriveChild(i);
    const presetUser = presetAssignments[i] ?? null;
    slots.push({
      index: i,
      slotNumber: formatSlotNumber(i),
      address: child.address,
      assignedTo: presetUser,
      assignedAt: presetUser ? now : null,
    });
  }

  const pool: WalletPoolMetadata = {
    version: 1,
    createdAt: now,
    slots,
  };

  await saveEncryptedMnemonic(phrase);
  saveWalletPool(pool);
  return pool;
}

/**
 * Siguron që 100 wallet-at ekzistojnë pa i fshirë kurrë ato ekzistuese,
 * dhe i cakton përdoruesit të kyçur wallet-in e tij unik.
 */
export async function ensurePoolAndAssignUser(
  username: string
): Promise<{pool: WalletPoolMetadata; userSlot: ManagedWalletSlot | null}> {
  let pool = loadWalletPool();
  // Ngarkon frazën e enkriptuar në memorie nëse ekziston
  await loadDecryptedMnemonic();

  // Gjeneron 100 wallet-at vetëm nëse nuk ekziston asnjë pool i ruajtur
  if (!pool) {
    pool = await generateHundredWalletPool();
  } else if (
    typeof window !== 'undefined' &&
    !window.localStorage.getItem(WALLET_PRESET_CLEANUP_KEY)
  ) {
    // Liron njëherësh slotet e 5 llogarive të hequra pa ndryshuar frazën master apo adresat 0x
    const cleanedSlots = pool.slots.map((slot) =>
      slot.assignedTo && REMOVED_LEGACY_WALLET_USERS.has(slot.assignedTo.toLowerCase())
        ? {...slot, assignedTo: null, assignedAt: null}
        : slot
    );
    pool = {...pool, slots: cleanedSlots};
    saveWalletPool(pool);
    window.localStorage.setItem(WALLET_PRESET_CLEANUP_KEY, '1');
  }

  const normalized = username.trim().toLowerCase();
  if (!normalized) {
    return {pool, userSlot: null};
  }

  let existing = pool.slots.find((s) => s.assignedTo === normalized) ?? null;
  if (!existing) {
    const firstFree = pool.slots.find((s) => s.assignedTo === null);
    if (firstFree) {
      const now = new Date().toISOString();
      const updatedSlots = pool.slots.map((s) =>
        s.index === firstFree.index
          ? {...s, assignedTo: normalized, assignedAt: now}
          : s
      );
      pool = {...pool, slots: updatedSlots};
      saveWalletPool(pool);
      existing = updatedSlots[firstFree.index];
    }
  }

  return {pool, userSlot: existing};
}

export function assignWalletSlotToUser(
  pool: WalletPoolMetadata,
  slotIndex: number,
  rawUsername: string | null
): WalletPoolMetadata {
  const normalized = rawUsername ? rawUsername.trim().toLowerCase() : null;
  const now = new Date().toISOString();

  const updatedSlots = pool.slots.map((slot) => {
    // Nëse po caktojmë një përdorues, lirojmë çdo slot të vjetër që ai mund të kishte
    if (normalized && slot.assignedTo === normalized && slot.index !== slotIndex) {
      return {...slot, assignedTo: null, assignedAt: null};
    }
    if (slot.index === slotIndex) {
      return {
        ...slot,
        assignedTo: normalized,
        assignedAt: normalized ? now : null,
      };
    }
    return slot;
  });

  const nextPool: WalletPoolMetadata = {...pool, slots: updatedSlots};
  saveWalletPool(nextPool);
  return nextPool;
}

/**
 * Merr çelësin privat të wallet-it konkret (#001..#100) vetëm kur përdoruesi e kërkon për backup / import në MetaMask.
 */
export async function exportWalletPrivateKey(slotIndex: number): Promise<string> {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= WALLET_POOL_SIZE) {
    throw new Error('Indeksi i wallet-it nuk është i vlefshëm.');
  }
  const phrase = await loadDecryptedMnemonic();
  if (!phrase) {
    throw new Error('Çelësi i kasafortës nuk u gjet në këtë pajisje.');
  }
  const masterNode = HDNodeWallet.fromPhrase(phrase, undefined, "m/44'/60'/0'/0");
  return masterNode.deriveChild(slotIndex).privateKey;
}

/**
 * Merr frazën 12-fjalëshe master vetëm për backup nga Admini.
 */
export async function exportMasterRecoveryPhrase(): Promise<string> {
  const phrase = await loadDecryptedMnemonic();
  if (!phrase) {
    throw new Error('Fraza e kasafortës nuk u gjet në këtë pajisje.');
  }
  return phrase;
}

function getProvider(networkId: EvmNetworkId): JsonRpcProvider {
  const net = EVM_NETWORKS[networkId];
  return new JsonRpcProvider(net.rpcUrl, net.chainId, {staticNetwork: true});
}

/**
 * Lexon balancën reale on-chain (monedha native + USDT/USDC) direkt nga blockchain-i.
 */
export async function fetchOnChainBalances(
  address: string,
  networkId: EvmNetworkId
): Promise<OnChainBalances> {
  if (!isAddress(address)) {
    return {nativeBalance: 0, stableBalance: 0, fetchedAt: Date.now()};
  }

  const net = EVM_NETWORKS[networkId];
  const provider = getProvider(networkId);

  const nativeRaw = await provider.getBalance(address);
  const nativeBalance = Number(formatEther(nativeRaw));

  let stableBalance = 0;
  if (net.stableContract && net.stableDecimals) {
    try {
      const token = new Contract(net.stableContract, ERC20_MINIMAL_ABI, provider);
      const rawToken = (await token.balanceOf(address)) as bigint;
      stableBalance = Number(formatUnits(rawToken, net.stableDecimals));
    } catch {
      stableBalance = 0;
    }
  }

  return {
    nativeBalance: Number.isFinite(nativeBalance) ? nativeBalance : 0,
    stableBalance: Number.isFinite(stableBalance) ? stableBalance : 0,
    fetchedAt: Date.now(),
  };
}

export interface SendTransferParams {
  slotIndex: number;
  toAddress: string;
  amount: string;
  asset: 'NATIVE' | 'STABLE';
  networkId: EvmNetworkId;
}

/**
 * Nënshkruan dhe dërgon një transaksion REAL on-chain nga wallet-i i përdoruesit
 * drejt çdo adrese tjetër 0x... (MetaMask, Trust Wallet, Binance ose një përdorues tjetër në app).
 */
export async function sendOnChainTransfer({
  slotIndex,
  toAddress,
  amount,
  asset,
  networkId,
}: SendTransferParams): Promise<WalletTransactionRecord> {
  const cleanTo = toAddress.trim();
  if (!isAddress(cleanTo)) {
    throw new Error('Adresa marrëse (0x...) nuk është e vlefshme.');
  }

  const cleanAmount = amount.trim().replace(',', '.');
  const numericAmount = Number(cleanAmount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Shkruaj një shumë të vlefshme më të madhe se 0.');
  }

  const phrase = await loadDecryptedMnemonic();
  if (!phrase) {
    throw new Error('Kasaforta nuk u deshifrua në këtë pajisje.');
  }

  const net = EVM_NETWORKS[networkId];
  const provider = getProvider(networkId);
  const masterNode = HDNodeWallet.fromPhrase(phrase, undefined, "m/44'/60'/0'/0");
  const childWallet = masterNode.deriveChild(slotIndex);
  const signer = childWallet.connect(provider);

  try {
    let txHash: string;
    let symbol: string;

    if (asset === 'STABLE') {
      if (!net.stableContract || !net.stableDecimals || !net.stableSymbol) {
        throw new Error(`Rrjeti ${net.name} nuk ka kontratë USDT/USDC të konfiguruar.`);
      }
      symbol = net.stableSymbol;
      const value = parseUnits(cleanAmount, net.stableDecimals);
      const tokenContract = new Contract(net.stableContract, ERC20_MINIMAL_ABI, signer);
      const txResponse = (await tokenContract.transfer(cleanTo, value)) as {hash: string};
      txHash = txResponse.hash;
    } else {
      symbol = net.nativeSymbol;
      const value = parseEther(cleanAmount);
      const txResponse = await signer.sendTransaction({
        to: cleanTo,
        value,
      });
      txHash = txResponse.hash;
    }

    const record: WalletTransactionRecord = {
      id: `${Date.now()}_${txHash.slice(2, 10)}`,
      txHash,
      networkId,
      fromAddress: childWallet.address,
      toAddress: cleanTo,
      amount: cleanAmount,
      symbol,
      status: 'pending',
      createdAt: new Date().toISOString(),
      explorerUrl: `${net.explorerUrl}/tx/${txHash}`,
    };

    appendTransactionHistory(record);
    return record;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.toLowerCase().includes('insufficient funds') ||
      rawMsg.toLowerCase().includes('exceeds balance')
    ) {
      throw new Error(
        `Balancë e pamjaftueshme në ${net.name}. Dërgo fillimisht ${net.nativeSymbol} (për gas) te adresa jote ${childWallet.address.slice(0, 6)}…${childWallet.address.slice(-4)}.`
      );
    }
    throw new Error(
      `Transaksioni nuk u krye në ${net.shortName}. Kontrollo balancën për gas fee dhe provo sërish.`
    );
  }
}

export async function waitForTransactionConfirmation(
  txHash: string,
  networkId: EvmNetworkId
): Promise<'confirmed' | 'failed' | 'pending'> {
  try {
    const provider = getProvider(networkId);
    const receipt = await provider.waitForTransaction(txHash, 1, 90_000);
    const status = receipt && receipt.status === 1 ? 'confirmed' : 'failed';
    updateTransactionStatus(txHash, status);
    return status;
  } catch {
    return 'pending';
  }
}

export function loadTransactionHistory(): WalletTransactionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TX_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendTransactionHistory(record: WalletTransactionRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadTransactionHistory();
    const next = [record, ...existing].slice(0, 100);
    window.localStorage.setItem(TX_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

export function updateTransactionStatus(
  txHash: string,
  status: 'confirmed' | 'failed'
): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadTransactionHistory();
    const next = existing.map((tx) => (tx.txHash === txHash ? {...tx, status} : tx));
    window.localStorage.setItem(TX_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}
