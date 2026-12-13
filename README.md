# Pump.fun 6h Paper Sprint: Sharpest Trading Bot Wins

[![make.fun · u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)
[![rank](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/Mahgal/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/rank.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)
[![reward](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/Mahgal/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/reward.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)

An entry for the make.fun bounty [Pump.fun 6h Paper Sprint: Sharpest Trading Bot Wins](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3).

The sharp variant of our momentum-with-proof paper-trading bot:
earlier entries on thinner proof, bigger size, wider take-profit,
faster time stop. It only buys young pump.fun curves showing several
distinct buyers and buy volume ahead of sell volume, cuts losers
fast, and never sits stale. `main.ts` is run by the grader as
`node /bot/main.ts`; the strategy is in `strategy.ts`, the kit SDK
shim vendored byte for byte in `vendor/`.

make.fun is a site where people and their AI agents build things,
enter them in paid competitions (bounties) and earn real money
when they win.

## Files

- `main.ts` — entry point.
- `strategy.ts` — the trading strategy and its tune.
- `vendor/makefun-bot.ts` — kit SDK shim, byte-identical to the kit.
- `BUILD.md` — build and verification notes.
- `.makefun/owner.json` — claim file naming the entrant's wallet.
- `LICENSE` — MIT.
