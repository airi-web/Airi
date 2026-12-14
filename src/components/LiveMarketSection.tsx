import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {ChevronDown, ChevronUp, Plus} from 'lucide-react';
import {
  DEFAULT_WATCHLIST_PAIRS,
  formatChartTimestamp,
  formatCryptoPrice,
  formatPercentChange,
  formatRawPrice,
  normalizePairToSymbol,
  type ChartInterval,
  type LiveTicker,
  type PricePoint,
} from '../utils/market';

interface LiveMarketSectionProps {
  tickers: Record<string, LiveTicker>;
  sparklines: Record<string, number[]>;
  connectionState: 'connecting' | 'live' | 'offline';
  isAdmin: boolean;
  fetchChartHistory: (symbol: string, interval: ChartInterval) => Promise<PricePoint[]>;
  onQuickCreateSignal: (pair: string, liveEntry: string) => void;
}

const CHART_INTERVALS: ChartInterval[] = ['15m', '1h', '4h', '1D'];

/**
 * Sparkline minimaliste SVG për kartelën e secilës kriptomonedhë.
 */
const MiniSparkline: React.FC<{values: number[]; positive: boolean}> = ({
  values,
  positive,
}) => {
  const gradId = useId();
  if (values.length < 2) {
    return <div className="h-8 w-full rounded bg-white/[0.03]" aria-hidden="true" />;
  }

  const width = 120;
  const height = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stroke = positive ? '#00e599' : '#ff3b57';

  const coords = values.map((val, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - 3 - ((val - min) / range) * (height - 6);
    return [x, y] as const;
  });

  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-8 w-full overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Seksioni "Lëvizja e Tregut" me çmime live në kohë reale (WebSocket),
 * sparklines dhe grafik interaktiv me timeframe 15m / 1h / 4h / 1D.
 */
export const LiveMarketSection: React.FC<LiveMarketSectionProps> = ({
  tickers,
  sparklines,
  connectionState,
  isAdmin,
  fetchChartHistory,
  onQuickCreateSignal,
}) => {
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [interval, setInterval] = useState<ChartInterval>('15m');
  const [chartPoints, setChartPoints] = useState<PricePoint[]>([]);
  const [isLoadingChart, setIsLoadingChart] = useState(false);
  const [showChart, setShowChart] = useState(true);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [flashMap, setFlashMap] = useState<Record<string, 'up' | 'down' | null>>({});

  const prevPricesRef = useRef<Record<string, number>>({});
  const chartGradId = useId();

  // Efekt delikat 350ms kur çmimi ndryshon nga WebSocket-i
  useEffect(() => {
    const changed: Record<string, 'up' | 'down'> = {};
    for (const pair of DEFAULT_WATCHLIST_PAIRS) {
      const sym = normalizePairToSymbol(pair);
      if (!sym) continue;
      const ticker = tickers[sym];
      if (!ticker) continue;
      const prev = prevPricesRef.current[sym];
      if (prev !== undefined && prev !== ticker.price) {
        changed[sym] = ticker.price > prev ? 'up' : 'down';
      }
      prevPricesRef.current[sym] = ticker.price;
    }

    const keys = Object.keys(changed);
    if (keys.length === 0) return;

    setFlashMap((prev) => ({...prev, ...changed}));
    const timer = window.setTimeout(() => {
      setFlashMap((prev) => {
        const next = {...prev};
        for (const k of keys) next[k] = null;
        return next;
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [tickers]);

  // Ngarkon të dhënat e grafikut sa herë ndryshon monedha ose timeframe-i
  useEffect(() => {
    if (!showChart) return;
    let cancelled = false;
    setIsLoadingChart(true);
    setHoverIndex(null);

    fetchChartHistory(selectedSymbol, interval).then((points) => {
      if (cancelled) return;
      setChartPoints(points);
      setIsLoadingChart(false);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedSymbol, interval, showChart, fetchChartHistory]);

  const selectedTicker = tickers[selectedSymbol];

  // Përditëson pikën e fundit të grafikut në kohë reale me çmimin WebSocket
  const liveChartPoints = useMemo(() => {
    if (chartPoints.length === 0) return [];
    if (!selectedTicker) return chartPoints;
    const copy = [...chartPoints];
    const last = copy[copy.length - 1];
    copy[copy.length - 1] = {
      ...last,
      price: selectedTicker.price,
      high: Math.max(last.high, selectedTicker.price),
      low: Math.min(last.low, selectedTicker.price),
    };
    return copy;
  }, [chartPoints, selectedTicker]);

  // Llogarit gjeometrinë e grafikut SVG
  const chartGeometry = useMemo(() => {
    if (liveChartPoints.length < 2) return null;
    const width = 640;
    const height = 180;
    const padTop = 14;
    const padBottom = 16;

    const prices = liveChartPoints.map((p) => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const range = max - min || max * 0.001 || 1;
    const firstPrice = prices[0];
    const lastPrice = prices[prices.length - 1];
    const periodChangePct = firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0;
    const isPositive = periodChangePct >= 0;

    const coords = liveChartPoints.map((pt, idx) => {
      const x = (idx / (liveChartPoints.length - 1)) * width;
      const y =
        padTop + (1 - (pt.price - min) / range) * (height - padTop - padBottom);
      return {x, y, pt};
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

    return {
      width,
      height,
      min,
      max,
      mid: (min + max) / 2,
      periodChangePct,
      isPositive,
      coords,
      linePath,
      areaPath,
    };
  }, [liveChartPoints]);

  const activeHoverPoint =
    hoverIndex !== null && chartGeometry
      ? chartGeometry.coords[hoverIndex] ?? null
      : null;

  const displayedPrice = activeHoverPoint
    ? activeHoverPoint.pt.price
    : selectedTicker?.price;

  const handleChartPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!chartGeometry) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (chartGeometry.coords.length - 1));
    setHoverIndex(idx);
  };

  return (
    <section aria-label="Lëvizja e tregut në kohë reale" className="flex flex-col gap-3.5">
      {/* Header i seksionit */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="font-display text-lg sm:text-[1.25rem] font-bold text-white truncate">
            Lëvizja e Tregut
          </h2>
          {connectionState === 'live' ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#00e599] whitespace-nowrap shrink-0">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#00e599] animate-pulse"
                aria-hidden="true"
              />
              Live
            </span>
          ) : connectionState === 'connecting' ? (
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/40 whitespace-nowrap shrink-0">
              Duke u lidhur…
            </span>
          ) : (
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-amber-400 whitespace-nowrap shrink-0">
              Offline
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowChart((prev) => !prev)}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#14171f] border border-white/[0.08] px-3 text-xs font-medium text-white/70 transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{showChart ? 'Fshih grafikun' : 'Shfaq grafikun'}</span>
          {showChart ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* 5 kartelat live të kriptomonedhave kryesore */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:gap-3 sm:overflow-visible sm:pb-0">
        {DEFAULT_WATCHLIST_PAIRS.map((pair) => {
          const sym = normalizePairToSymbol(pair) ?? '';
          const ticker = tickers[sym];
          const series = sparklines[sym] ?? [];
          const isSelected = selectedSymbol === sym;
          const isPositive = (ticker?.changePercent24h ?? 0) >= 0;
          const flash = flashMap[sym];

          const priceTextClass =
            flash === 'up'
              ? 'text-[#00e599]'
              : flash === 'down'
                ? 'text-[#ff3b57]'
                : 'text-white';

          return (
            <button
              key={pair}
              type="button"
              onClick={() => {
                setSelectedSymbol(sym);
                if (!showChart) setShowChart(true);
              }}
              className={`min-w-[148px] sm:min-w-0 flex flex-col gap-2 rounded-2xl border p-3.5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5500] ${
                isSelected
                  ? 'bg-[#14171f] border-[#ff5500]/50 shadow-[0_0_24px_rgba(255,85,0,0.08)]'
                  : 'bg-[#101217] border-white/[0.08] hover:bg-[#13161c] hover:border-white/[0.16]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-extrabold tracking-[-0.02em] text-white">
                  {ticker?.baseAsset ?? pair.split('/')[0]}
                </span>
                <span
                  className={`font-mono tabular-nums text-[11px] font-bold ${
                    isPositive ? 'text-[#00e599]' : 'text-[#ff3b57]'
                  }`}
                >
                  {ticker ? formatPercentChange(ticker.changePercent24h) : '—'}
                </span>
              </div>

              <div
                className={`font-mono tabular-nums text-sm sm:text-[0.95rem] font-bold tracking-tight transition-colors duration-200 truncate ${priceTextClass}`}
              >
                {ticker ? `$${formatCryptoPrice(ticker.price)}` : 'Duke ngarkuar…'}
              </div>

              <MiniSparkline values={series} positive={isPositive} />
            </button>
          );
        })}
      </div>

      {/* Grafiku interaktiv live për monedhën e zgjedhur */}
      {showChart && (
        <div className="rounded-2xl bg-[#101217] border border-white/[0.08] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-base sm:text-lg font-extrabold tracking-[-0.02em] text-white">
                  {selectedTicker?.pair ??
                    `${selectedSymbol.replace('USDT', '')}/USDT`}
                </span>
                <span className="font-mono tabular-nums text-lg sm:text-2xl font-bold tracking-tight text-white">
                  {displayedPrice !== undefined
                    ? `$${formatCryptoPrice(displayedPrice)}`
                    : '—'}
                </span>
                {selectedTicker && !activeHoverPoint && (
                  <span
                    className={`font-mono tabular-nums text-xs font-bold ${
                      selectedTicker.changePercent24h >= 0
                        ? 'text-[#00e599]'
                        : 'text-[#ff3b57]'
                    }`}
                  >
                    {formatPercentChange(selectedTicker.changePercent24h)} (24h)
                  </span>
                )}
                {activeHoverPoint && (
                  <span className="font-mono text-xs text-white/50">
                    {formatChartTimestamp(activeHoverPoint.pt.time, interval)}
                  </span>
                )}
              </div>

              {selectedTicker && (
                <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-white/40">
                  <span>
                    24h High:{' '}
                    <span className="text-white/75">
                      ${formatCryptoPrice(selectedTicker.high24h)}
                    </span>
                  </span>
                  <span>·</span>
                  <span>
                    24h Low:{' '}
                    <span className="text-white/75">
                      ${formatCryptoPrice(selectedTicker.low24h)}
                    </span>
                  </span>
                </div>
              )}
            </div>

            {/* Kontrollet e timeframe + butoni i shpejtë për sinjal */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex rounded-lg bg-[#14171f] border border-white/[0.08] p-0.5 gap-0.5">
                {CHART_INTERVALS.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setInterval(tf)}
                    className={`min-h-[30px] rounded-md px-2.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                      interval === tf
                        ? 'bg-[#ff5500] text-white'
                        : 'text-white/45 hover:text-white'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              {isAdmin && selectedTicker && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickCreateSignal(
                      selectedTicker.pair,
                      formatRawPrice(selectedTicker.price)
                    )
                  }
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#ff5500]/12 border border-[#ff5500]/35 px-3 font-mono text-[11px] font-bold uppercase tracking-[0.04em] text-[#ff5500] transition-colors hover:bg-[#ff5500] hover:text-white whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                  <span>Sinjal</span>
                </button>
              )}
            </div>
          </div>

          {/* Zona e grafikut SVG */}
          <div className="relative mt-4 rounded-xl bg-black/35 border border-white/[0.04] p-3 sm:p-4">
            {isLoadingChart && !chartGeometry ? (
              <div className="flex h-[175px] items-center justify-center font-mono text-xs text-white/35">
                Duke ngarkuar lëvizjen live…
              </div>
            ) : !chartGeometry ? (
              <div className="flex h-[175px] items-center justify-center font-mono text-xs text-white/35">
                Të dhënat e grafikut nuk janë të disponueshme offline.
              </div>
            ) : (
              <div className="relative">
                {/* Etiketat e çmimit max / mid / min */}
                <div
                  className="pointer-events-none absolute inset-y-1 right-0 z-10 flex flex-col justify-between text-right font-mono tabular-nums text-[10px] text-white/40"
                  aria-hidden="true"
                >
                  <span className="rounded bg-[#090a0d]/80 px-1.5 py-0.5">
                    ${formatCryptoPrice(chartGeometry.max)}
                  </span>
                  <span className="rounded bg-[#090a0d]/80 px-1.5 py-0.5">
                    ${formatCryptoPrice(chartGeometry.mid)}
                  </span>
                  <span className="rounded bg-[#090a0d]/80 px-1.5 py-0.5">
                    ${formatCryptoPrice(chartGeometry.min)}
                  </span>
                </div>

                <svg
                  viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                  className="h-[175px] sm:h-[200px] w-full touch-none select-none overflow-visible"
                  preserveAspectRatio="none"
                  onPointerMove={handleChartPointerMove}
                  onPointerLeave={() => setHoverIndex(null)}
                  role="img"
                  aria-label={`Grafiku i lëvizjes live për ${selectedTicker?.pair ?? selectedSymbol}`}
                >
                  <defs>
                    <linearGradient id={chartGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={chartGeometry.isPositive ? '#00e599' : '#ff3b57'}
                        stopOpacity="0.26"
                      />
                      <stop
                        offset="100%"
                        stopColor={chartGeometry.isPositive ? '#00e599' : '#ff3b57'}
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {/* Vijat ndihmëse horizontale */}
                  {[0.15, 0.5, 0.85].map((ratio) => (
                    <line
                      key={ratio}
                      x1="0"
                      y1={chartGeometry.height * ratio}
                      x2={chartGeometry.width}
                      y2={chartGeometry.height * ratio}
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="4 4"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}

                  {/* Sipërfaqja me gradient dhe vija kryesore */}
                  <path d={chartGeometry.areaPath} fill={`url(#${chartGradId})`} />
                  <path
                    d={chartGeometry.linePath}
                    fill="none"
                    stroke={chartGeometry.isPositive ? '#00e599' : '#ff3b57'}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />

                  {/* Vija vertikale e hover-it */}
                  {activeHoverPoint && (
                    <>
                      <line
                        x1={activeHoverPoint.x}
                        y1={0}
                        x2={activeHoverPoint.x}
                        y2={chartGeometry.height}
                        stroke="rgba(255,255,255,0.22)"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle
                        cx={activeHoverPoint.x}
                        cy={activeHoverPoint.y}
                        r="4.5"
                        fill={chartGeometry.isPositive ? '#00e599' : '#ff3b57'}
                        stroke="#090a0d"
                        strokeWidth="2"
                      />
                    </>
                  )}

                  {/* Pika e fundit live */}
                  {!activeHoverPoint && (
                    <circle
                      cx={chartGeometry.coords[chartGeometry.coords.length - 1].x}
                      cy={chartGeometry.coords[chartGeometry.coords.length - 1].y}
                      r="4"
                      fill={chartGeometry.isPositive ? '#00e599' : '#ff3b57'}
                      stroke="#090a0d"
                      strokeWidth="2"
                    />
                  )}
                </svg>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
