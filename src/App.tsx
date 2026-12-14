import {useMemo, useState} from 'react';
import {Activity, Plus} from 'lucide-react';
import {AccountWalletCard, type WalletModalTab} from './components/AccountWalletCard';
import {AccountWalletModal} from './components/AccountWalletModal';
import {AdminModal} from './components/AdminModal';
import {AuthScreen} from './components/AuthScreen';
import {Header} from './components/Header';
import {LiveMarketSection} from './components/LiveMarketSection';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PaperTradingSection} from './components/PaperTradingSection';
import {PWAInstallBanner} from './components/PWAInstallBanner';
import {SignalCard} from './components/SignalCard';
import {SignalDetailModal} from './components/SignalDetailModal';
import {StatsGrid} from './components/StatsGrid';
import {useAuth} from './context/AuthContext';
import {useLiveCryptoPrices} from './hooks/useLiveCryptoPrices';
import {useMemberAccounts} from './hooks/useMemberAccounts';
import {usePaperTrading} from './hooks/usePaperTrading';
import {useReferral} from './hooks/useReferral';
import {useSignals} from './hooks/useSignals';
import {useUserWallet} from './hooks/useUserWallet';
import type {SignalFilter} from './types/signal';

const FILTER_OPTIONS: {id: SignalFilter; label: string}[] = [
  {id: 'all', label: 'Të gjitha'},
  {id: 'active', label: 'Aktive'},
  {id: 'hit_tp', label: 'Hit TP'},
  {id: 'stopped_out', label: 'Stopped Out'},
];

export default function App() {
  const {
    firebaseUser,
    isAuthenticated,
    isCloudSynced,
    authReady,
    isAdmin,
    displayUsername,
    logout,
  } = useAuth();

  const {
    signals,
    stats,
    loading: signalsLoading,
    addSignal,
    updateSignalStatus,
    deleteSignal,
    clearAllSignals,
  } = useSignals({
    authReady,
    firebaseUserId: firebaseUser?.uid ?? null,
    isAuthenticated,
  });

  const {
    members,
    unsyncedPresetCount,
    syncPresetMembersToCloud,
    addMemberAccount,
    toggleMemberStatus,
    deleteMemberAccount,
  } = useMemberAccounts({
    authReady,
    firebaseUserId: firebaseUser?.uid ?? null,
    isAuthenticated,
  });

  const signalPairs = useMemo(
    () => signals.map((item) => item.pair),
    [signals]
  );

  const {
    tickers,
    sparklines,
    connectionState,
    getTickerByPair,
    fetchChartHistory,
  } = useLiveCryptoPrices(signalPairs);

  const {
    pool: walletPool,
    poolReady,
    userSlot,
    customName,
    selectedNetwork,
    networkConfig,
    balances: walletBalances,
    balanceLoading: walletBalanceLoading,
    balanceError: walletBalanceError,
    totalBalanceUsd,
    userTransactions,
    assignedMembers,
    sending: walletSending,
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
  } = useUserWallet(displayUsername, isAdmin, tickers);

  const {inviteUrl, invitedCount, isVip, referredBy} = useReferral(displayUsername);
  const {
    demoBalance,
    totalDemoEquity,
    totalUnrealizedPnl,
    openPositions,
    closedTrades,
    openPosition,
    closePosition,
    resetDemoAccount,
  } = usePaperTrading(displayUsername, tickers);

  const [activeFilter, setActiveFilter] = useState<SignalFilter>('all');
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [walletModalTab, setWalletModalTab] = useState<WalletModalTab>('receive');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminPrefill, setAdminPrefill] = useState<{
    pair: string;
    entry: string;
  } | null>(null);
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>(null);

  const selectedSignal = useMemo(
    () => signals.find((item) => item.id === selectedSignalId) ?? null,
    [signals, selectedSignalId]
  );

  const filteredSignals = useMemo(() => {
    if (activeFilter === 'all') return signals;
    return signals.filter((signal) => signal.status === activeFilter);
  }, [signals, activeFilter]);

  // Gjendja e ngarkimit fillestar derisa Firebase Auth të verifikojë sesionin e ruajtur
  if (!authReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-[#f0f2f5]">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#14171f] border border-[#ff5500]/35 shadow-[0_0_24px_rgba(255,85,0,0.2)]">
          <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none">
            <path
              d="M4 17H9.5L12.5 9.5L16.5 23L20 13.5L22.5 17H28"
              stroke="#ff5500"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-white/45">
          CryptoPulse
        </p>
      </div>
    );
  }

  // Ekrani i parë: Login / Register para hyrjes në aplikacion
  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const handleOpenAdmin = () => {
    setAdminPrefill(null);
    setIsAdminOpen(true);
  };

  const handleQuickCreateSignal = (pair: string, liveEntry: string) => {
    setAdminPrefill({pair, entry: liveEntry});
    setIsAdminOpen(true);
  };

  const handleOpenWalletModal = (tab: WalletModalTab) => {
    setWalletModalTab(tab);
    setIsAccountOpen(true);
  };

  return (
    <div className="flex min-h-dvh flex-col text-[#f0f2f5]">
      {/* Header kryesor me emrin/wallet-in e përdoruesit, Admin (vetëm për adminin) dhe Dil */}
      <Header
        username={displayUsername}
        displayName={customName}
        isAdmin={isAdmin}
        onOpenAccount={() => handleOpenWalletModal('account')}
        onOpenAdmin={handleOpenAdmin}
        onLogout={logout}
      />

      {/* Kontejneri kryesor responsiv (max-width 1080px) */}
      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-5 px-4 pt-5 pb-8 sm:px-8">
        {/* Njoftimi offline kur nuk ka internet */}
        <OfflineIndicator />

        {/* Banner "Shto në Home Screen" për instalim PWA */}
        <PWAInstallBanner />

        {/* Kartela kryesore: Llogaria ime, Emri im & Wallet-i im (#001-#100) */}
        <AccountWalletCard
          username={displayUsername}
          customName={customName}
          isAdmin={isAdmin}
          userSlot={userSlot}
          networkConfig={networkConfig}
          balances={walletBalances}
          balanceLoading={walletBalanceLoading}
          totalBalanceUsd={totalBalanceUsd}
          onRefreshBalances={refreshBalances}
          onOpenWalletModal={handleOpenWalletModal}
        />

        {/* 3 kartelat statistike (Track Record) */}
        <StatsGrid stats={stats} />

        {/* Linku i Ftesës (?ref=) + Paper Trading DEMO me çmime reale live */}
        <PaperTradingSection
          tickers={tickers}
          demoBalance={demoBalance}
          totalDemoEquity={totalDemoEquity}
          totalUnrealizedPnl={totalUnrealizedPnl}
          openPositions={openPositions}
          closedTrades={closedTrades}
          inviteUrl={inviteUrl}
          invitedCount={invitedCount}
          isVip={isVip}
          referredBy={referredBy}
          onOpenPosition={openPosition}
          onClosePosition={closePosition}
          onResetDemo={resetDemoAccount}
        />

        {/* Seksioni i lëvizjes live të kriptomonedhave (WebSocket + Grafiku) */}
        <LiveMarketSection
          tickers={tickers}
          sparklines={sparklines}
          connectionState={connectionState}
          isAdmin={isAdmin}
          fetchChartHistory={fetchChartHistory}
          onQuickCreateSignal={handleQuickCreateSignal}
        />

        {/* Seksioni i listës së sinjaleve */}
        <section aria-label="Lista e sinjaleve" className="flex flex-1 flex-col gap-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-lg sm:text-[1.25rem] font-bold text-white">
                Sinjalet e Tregtimit
              </h1>
              <span className="font-mono tabular-nums text-xs text-white/40">
                {filteredSignals.length}{' '}
                {filteredSignals.length === 1 ? 'sinjal' : 'sinjale'}
              </span>
            </div>

            {/* Filtrat interaktivë të statusit */}
            <div
              role="tablist"
              aria-label="Filtro sinjalet sipas statusit"
              className="grid grid-cols-4 gap-1 rounded-[10px] bg-[#14171f] border border-white/[0.08] p-1 sm:inline-flex"
            >
              {FILTER_OPTIONS.map((option) => {
                const isSelected = activeFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveFilter(option.id)}
                    className={`min-h-[34px] rounded-[7px] px-2.5 sm:px-3.5 py-[7px] text-xs font-semibold transition-colors duration-150 whitespace-nowrap truncate cursor-pointer ${
                      isSelected
                        ? 'bg-[#ff5500] text-white'
                        : 'text-white/50 hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista e sinjaleve ose Empty State */}
          {signalsLoading && signals.length === 0 ? (
            <div className="rounded-2xl bg-[#101217] border border-white/[0.08] px-6 py-12 text-center font-mono text-xs text-white/40">
              Duke sinkronizuar sinjalet live…
            </div>
          ) : filteredSignals.length > 0 ? (
            <div className="flex flex-col gap-3">
              {filteredSignals.map((signal) => (
                <SignalCard
                  key={signal.id}
                  signal={signal}
                  livePrice={getTickerByPair(signal.pair)?.price}
                  onSelect={(item) => setSelectedSignalId(item.id)}
                  onPaperTrade={(item) => {
                    openPosition(item.pair, item.direction, 250);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#101217] border border-white/[0.08] px-6 py-14 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#14171f] border border-white/[0.08] text-white/40"
                aria-hidden="true"
              >
                <Activity className="h-5 w-5" />
              </div>

              <h2 className="mt-4 font-display text-base font-bold text-white">
                {signals.length === 0
                  ? 'Nuk ka sinjale të publikuara ende'
                  : 'Asnjë sinjal në këtë kategori'}
              </h2>
              <p className="mt-1.5 max-w-[300px] text-xs leading-relaxed text-white/45">
                {signals.length === 0
                  ? isAdmin
                    ? 'Publiko sinjalin e parë nga paneli Admin dhe ai do t’u shfaqet menjëherë të gjithë anëtarëve.'
                    : 'Sapo administratori të publikojë një sinjal të ri, ai do të shfaqet automatikisht këtu në kohë reale.'
                  : 'Ndrysho filtrin më lart për të parë sinjalet e tjera.'}
              </p>

              {signals.length === 0 && isAdmin && (
                <button
                  type="button"
                  onClick={handleOpenAdmin}
                  className="mt-5 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] bg-[#ff5500] px-4 font-mono text-xs font-bold uppercase tracking-[0.06em] text-white shadow-[0_4px_18px_rgba(255,85,0,0.3)] transition-colors hover:bg-[#ff661a] active:scale-[0.98] cursor-pointer"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Shto Sinjalin e Parë</span>
                </button>
              )}

              {signals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-[10px] bg-[#14171f] border border-white/[0.08] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.1] cursor-pointer"
                >
                  Shfaq të gjitha sinjalet
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Footer me disclaimer të detyrueshëm */}
      <footer className="mt-auto">
        <div className="mx-auto max-w-[1080px] px-4 sm:px-8">
          <div className="border-t border-white/[0.08] py-4 pb-safe text-center">
            <p className="font-mono text-[0.7rem] tracking-[0.04em] text-white/35">
              Nuk është këshillë financiare. Tregtimi i crypto përmban rrezik të lartë.
            </p>
          </div>
        </div>
      </footer>

      {/* Modali Admin (vetëm për Admin): sinjalet, llogaritë dhe 100 wallet-at */}
      {isAdmin && (
        <AdminModal
          isOpen={isAdminOpen}
          hasExistingSignals={signals.length > 0}
          prefill={adminPrefill}
          getLivePriceByPair={(pair) => getTickerByPair(pair)?.price}
          members={members}
          unsyncedPresetCount={unsyncedPresetCount}
          walletPool={walletPool}
          networkConfig={networkConfig}
          onAssignWalletSlot={assignSlot}
          onRegenerateWalletPool={regenerateHundredWallets}
          onRestoreWalletPool={restoreHundredWalletsFromPhrase}
          onRevealMasterPhrase={revealMasterPhrase}
          onSyncPresets={syncPresetMembersToCloud}
          onAddMember={addMemberAccount}
          onToggleMember={toggleMemberStatus}
          onDeleteMember={deleteMemberAccount}
          onClose={() => {
            setIsAdminOpen(false);
            setAdminPrefill(null);
          }}
          onAddSignal={async (input) => {
            await addSignal(input);
            if (activeFilter !== 'all' && activeFilter !== 'active') {
              setActiveFilter('all');
            }
          }}
          onClearAll={clearAllSignals}
        />
      )}

      {/* Modali i plotë i Wallet-it: Prano (QR), Dërgo (On-Chain) dhe Llogaria */}
      <AccountWalletModal
        isOpen={isAccountOpen}
        initialTab={walletModalTab}
        username={displayUsername}
        customName={customName}
        isAdmin={isAdmin}
        isCloudSynced={isCloudSynced}
        poolReady={poolReady}
        userSlot={userSlot}
        assignedMembers={assignedMembers}
        selectedNetwork={selectedNetwork}
        networkConfig={networkConfig}
        balances={walletBalances}
        balanceLoading={walletBalanceLoading}
        balanceError={walletBalanceError}
        totalBalanceUsd={totalBalanceUsd}
        transactions={userTransactions}
        sending={walletSending}
        onClose={() => setIsAccountOpen(false)}
        onRetryInitWallet={initializeWalletPool}
        onSelectNetwork={setSelectedNetwork}
        onRefreshBalances={refreshBalances}
        onSaveName={setCustomName}
        onSendTransfer={sendTransfer}
        onRevealPrivateKey={revealMyPrivateKey}
        onLogout={logout}
      />

      {/* Modali i detajeve të sinjalit me Hit TP / Stop Out (për Admin) dhe progresin live */}
      <SignalDetailModal
        signal={selectedSignal}
        livePrice={
          selectedSignal ? getTickerByPair(selectedSignal.pair)?.price : undefined
        }
        isAdmin={isAdmin}
        onClose={() => setSelectedSignalId(null)}
        onUpdateStatus={updateSignalStatus}
        onDelete={deleteSignal}
      />
    </div>
  );
}
