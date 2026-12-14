// Trade-Setup 3.0: die Suche steht in src/tradeSetup3.js (über Vite geladen, ladeTs3 reicht sie als ctx.ts3 herein).
export const ts3Kern = ({ symbol, candles, sessions, ts3 }) => ts3.tradeSetup3Suche({ symbol, candles, sessions });
