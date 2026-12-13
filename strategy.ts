// Sharpest-bot variant for the pump.fun 6h paper sprint: same
// momentum-with-proof framework as our sister entry, tuned hotter --
// earlier entries on thinner proof, bigger size, wider take-profit,
// faster time stop. This field pays the sharpest bot, not the safest.
//
// Idea: most fresh pump.fun curves die in minutes. The ones worth a
// paper position prove it first -- several distinct buyers, buy volume
// well ahead of sell volume, real SOL reserve already in the curve --
// and are still young enough that the move is not finished. We buy a
// small slice (the caps allow at most 1% of a mint's real reserve per
// batch anyway), take profit in two steps, cut losers fast, and never
// let a position sit stale. Cash that never trades loses nothing but
// the fees it never paid, so every filter is allowed to say no.

import type { BotState, OrderInput, Pubkey } from './vendor/makefun-bot.ts';
import { LAMPORTS_PER_SOL } from './vendor/makefun-bot.ts';

export interface Tune {
  minAgeSlots: number;      // let the first wash trades print before judging
  maxAgeSlots: number;      // after this the launch move is usually over
  minTrades: number;
  minBuyers: number;        // distinct buyers, the anti-wash filter
  minBuySellRatio: number;  // buy SOL vs sell SOL so far
  minRealSol: number;       // real reserve floor: proof of demand
  maxRealSol: number;       // near migration the curve gets crowded
  minPriceMultiple: number; // vs first seen price: momentum must exist
  maxPriceMultiple: number; // ...but not already vertical
  maxBuySol: number;        // our own size cap, below the harness cap
  minBuySol: number;        // below this, fees eat the trade
  takeProfit: number;       // value/cost: sell half
  takeProfitAll: number;    // value/cost: sell the rest
  stopLoss: number;         // value/cost: cut it
  trailArm: number;         // peak value/cost that arms the trailing stop
  trailGiveback: number;    // sell when value falls this far under peak
  timeStopSlots: number;    // flat after this long: leave
  hardStopSlots: number;    // leave regardless after this long
  staleSlots: number;       // no trades on the curve for this long: leave
  slippageBps: number;
}

export const TUNE: Tune = {
  minAgeSlots: 8,
  maxAgeSlots: 750,
  minTrades: 7,
  minBuyers: 5,
  minBuySellRatio: 2.0,
  minRealSol: 2,
  maxRealSol: 70,
  minPriceMultiple: 1.1,
  maxPriceMultiple: 4.5,
  // Revised once: 0.6 SOL -- sharpest field, let winners be sized.
  maxBuySol: 0.6,
  minBuySol: 0.03,
  takeProfit: 1.5,
  takeProfitAll: 2.2,
  stopLoss: 0.68,
  trailArm: 1.6,
  trailGiveback: 0.78,
  timeStopSlots: 1000,
  hardStopSlots: 3600,
  staleSlots: 600,
  slippageBps: 1200,
};

interface MintStats {
  buyers: Set<Pubkey>;
  buyLamports: bigint;
  sellLamports: bigint;
  firstPrice: number;
  lastTradeSlot: number;
  creator: Pubkey | null;
  creatorSold: boolean;
}

interface PositionMemory {
  entrySlot: number;
  peakRatio: number;
  scaledOut: boolean;
}

function priceOf(virtualQuote: bigint, virtualToken: bigint): number {
  if (virtualToken === 0n) return 0;
  return Number(virtualQuote) / Number(virtualToken);
}

export function makeStrategy(tune: Tune) {
  const stats = new Map<Pubkey, MintStats>();
  const memory = new Map<Pubkey, PositionMemory>();
  const traded = new Set<Pubkey>(); // one shot per mint; no revenge re-entry

  function statsFor(mint: Pubkey): MintStats {
    let s = stats.get(mint);
    if (s === undefined) {
      s = {
        buyers: new Set(),
        buyLamports: 0n,
        sellLamports: 0n,
        firstPrice: 0,
        lastTradeSlot: -1,
        creator: null,
        creatorSold: false,
      };
      stats.set(mint, s);
    }
    return s;
  }

  return {
    onBatch(state: BotState, batch: { slot: number; events: readonly any[] }): OrderInput[] {
      const orders: OrderInput[] = [];
      const slot = batch.slot;

      // Fold this batch's events into per-mint statistics.
      for (const e of batch.events) {
        if (e.event === 'CreateEvent') {
          const s = statsFor(e.mint);
          s.creator = e.creator;
          s.firstPrice = priceOf(BigInt(e.virtual_quote_reserves), BigInt(e.virtual_token_reserves));
        } else if (e.event === 'TradeEvent') {
          const s = statsFor(e.mint);
          s.lastTradeSlot = e.slot;
          if (s.firstPrice === 0) {
            s.firstPrice = priceOf(BigInt(e.virtual_quote_reserves), BigInt(e.virtual_token_reserves));
          }
          const amount = BigInt(e.quote_amount);
          if (e.is_buy) {
            s.buyers.add(e.user);
            s.buyLamports += amount;
          } else {
            s.sellLamports += amount;
            if (s.creator !== null && e.user === s.creator) s.creatorSold = true;
          }
        }
      }

      // Exits first: they free slots and cash for anything better.
      for (const [mint, holding] of state.positions) {
        const curve = state.curves.get(mint);
        if (curve === undefined || curve.complete || holding.token_amount === 0n) continue;
        let mem = memory.get(mint);
        if (mem === undefined) {
          mem = { entrySlot: slot, peakRatio: 1, scaledOut: false };
          memory.set(mint, mem);
        }
        const price = priceOf(curve.virtual_quote_reserves, curve.virtual_token_reserves);
        const value = Number(holding.token_amount) * price;
        const ratio = holding.cost_lamports > 0n ? value / Number(holding.cost_lamports) : 1;
        if (ratio > mem.peakRatio) mem.peakRatio = ratio;
        const s = stats.get(mint);
        const heldSlots = slot - mem.entrySlot;
        const stale = s !== undefined && s.lastTradeSlot >= 0 && slot - s.lastTradeSlot > tune.staleSlots;

        let sellFraction = 0;
        if (ratio <= tune.stopLoss) sellFraction = 1;
        else if (ratio >= tune.takeProfitAll) sellFraction = 1;
        else if (mem.peakRatio >= tune.trailArm && ratio <= mem.peakRatio * tune.trailGiveback) sellFraction = 1;
        else if (heldSlots > tune.hardStopSlots) sellFraction = 1;
        else if (heldSlots > tune.timeStopSlots && ratio < 1.05) sellFraction = 1;
        else if (stale && ratio < 1.1) sellFraction = 1;
        else if (!mem.scaledOut && ratio >= tune.takeProfit) sellFraction = 0.5;

        if (sellFraction > 0) {
          const amount = sellFraction >= 1
            ? holding.token_amount
            : (holding.token_amount * BigInt(Math.round(sellFraction * 100))) / 100n;
          if (amount > 0n) {
            orders.push({ side: 'sell', mint, token_amount: amount, max_slippage_bps: tune.slippageBps });
            if (sellFraction >= 1) memory.delete(mint);
            else mem.scaledOut = true;
          }
        }
      }

      // Entries: rank every young curve that passes all filters.
      const openSlots = state.hello.caps.max_open_positions - state.committedPositionCount();
      if (openSlots > 0 && orders.length < state.hello.caps.max_orders_per_batch) {
        const candidates: { mint: Pubkey; score: number; size: bigint }[] = [];
        const freeCash = state.freeCashLamports();
        for (const curve of state.curves.values()) {
          if (curve.complete || curve.created_slot === null) continue;
          if (traded.has(curve.mint) || state.positions.has(curve.mint)) continue;
          const age = slot - curve.created_slot;
          if (age < tune.minAgeSlots || age > tune.maxAgeSlots) continue;
          if (curve.trades < tune.minTrades) continue;
          const s = stats.get(curve.mint);
          if (s === undefined || s.creatorSold) continue;
          if (s.buyers.size < tune.minBuyers) continue;
          const ratio = s.sellLamports === 0n
            ? 99
            : Number(s.buyLamports) / Number(s.sellLamports);
          if (ratio < tune.minBuySellRatio) continue;
          const realSol = Number(curve.real_quote_reserves) / Number(LAMPORTS_PER_SOL);
          if (realSol < tune.minRealSol || realSol > tune.maxRealSol) continue;
          const price = priceOf(curve.virtual_quote_reserves, curve.virtual_token_reserves);
          if (s.firstPrice <= 0 || price <= 0) continue;
          const multiple = price / s.firstPrice;
          if (multiple < tune.minPriceMultiple || multiple > tune.maxPriceMultiple) continue;
          if (slot - s.lastTradeSlot > 120) continue; // momentum must be current

          const cap = state.maxBuyLamports(curve.mint);
          let size = (cap * 95n) / 100n;
          const ownCap = BigInt(Math.round(tune.maxBuySol * Number(LAMPORTS_PER_SOL)));
          if (size > ownCap) size = ownCap;
          if (size > freeCash / 2n) size = freeCash / 2n;
          if (size < BigInt(Math.round(tune.minBuySol * Number(LAMPORTS_PER_SOL)))) continue;

          // Score: demand breadth first, then reserve depth, then momentum.
          const score = s.buyers.size * 2 + Math.log10(realSol + 1) * 10 + Math.min(multiple, 3) * 3;
          candidates.push({ mint: curve.mint, score, size });
        }
        candidates.sort((a, b) => b.score - a.score || (a.mint < b.mint ? -1 : 1));
        for (const c of candidates.slice(0, openSlots)) {
          if (orders.length >= state.hello.caps.max_orders_per_batch) break;
          orders.push({
            side: 'buy',
            mint: c.mint,
            quote_lamports: c.size,
            max_slippage_bps: tune.slippageBps,
          });
          traded.add(c.mint);
          memory.set(c.mint, { entrySlot: slot, peakRatio: 1, scaledOut: false });
        }
      }

      return orders.slice(0, state.hello.caps.max_orders_per_batch);
    },
  };
}
