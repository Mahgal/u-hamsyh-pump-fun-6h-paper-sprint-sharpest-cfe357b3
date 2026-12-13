# BUILD — Pump.fun 6h Paper Sprint: Sharpest Trading Bot Wins

- Fee verified 2026-12-13 (this session): downloaded the official kit
  (https://make.fun/c/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/kit)
  and read competition.yaml + RULES.txt — no `entry_fee` field in the
  yaml, so entry is free. The API display field was not used as the
  fee verdict.
- Format: Node 22 bot, `node /bot/main.ts`, kit SDK
  (sdk/ts/makefun-bot.ts vendored byte for byte, sha256
  4e243d4a0adce99b66b6124dd5a9c06867a92f7a0dd03dc6d65195f2f9ebbf08).
  Capital 10 SOL, max 5 open positions, max order 1% of real reserve,
  latency 2 slots, net PnL ranking, must finish above hold-cash.
- Strategy (strategy.ts, written this session, revised once on size):
  sharp variant of our momentum-with-proof framework — earlier
  entries, 0.6 SOL size cap, wider take-profit (1.5x/2.2x), tighter
  time stop, creator-sold veto, one shot per mint.
- Local verification: synthetic hello/batch/done stream (create +
  12 distinct-buyer buys) run twice through `node main.ts` —
  byte-identical replies, one buy order of 68,399,999 lamports at
  1200 bps slippage on the qualifying curve, empty reply after.
- README carries the three make.fun badges for Mahgal/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3.
- owner.json wallet: user Binance Web3 wallet 24iPJy4Dr4SKc47nzw5Mnhknrv7FgpUWFXJKWJP58jhQ.
