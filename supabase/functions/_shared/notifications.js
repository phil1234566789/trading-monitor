// Versand und Geheimnisvergleich für dob-watcher, mt5-health und die MT5-Tools im MCP.
export async function secretMatches(actual, expected) {
  if (!expected || typeof actual !== 'string') return false;
  const digest = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(actual), digest(expected)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

export async function sendPushover(message, title, env, fetcher = fetch) {
  if (!env('PUSHOVER_APP_TOKEN') || !env('PUSHOVER_USER_KEY')) throw new Error('Pushover secrets missing');
  const body = new URLSearchParams({token: env('PUSHOVER_APP_TOKEN'), user: env('PUSHOVER_USER_KEY'), message, title});
  const response = await fetcher('https://api.pushover.net/1/messages.json', {method: 'POST', body, signal: AbortSignal.timeout(15000)});
  const data = await response.json();
  if (!response.ok || data.status !== 1) throw new Error(`Pushover rejected request (HTTP ${response.status})`);
  return {status: 'accepted'};
}

export async function sendTelegramText(text, env, fetcher = fetch) {
 if (!env('TELEGRAM_BOT_TOKEN') || !env('TELEGRAM_CHAT_ID')) throw new Error('Telegram secrets missing');
 let response;
 try {
  response = await fetcher(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendMessage`, {
   method:'POST', headers:{'Content-Type':'application/json'},
   body:JSON.stringify({chat_id:env('TELEGRAM_CHAT_ID'),text}),
   signal:AbortSignal.timeout(15000)
  });
 } catch { throw new Error('Telegram transport failed (acceptance unknown)'); }
 const body = await response.json();
 if (!response.ok || !body.ok) throw new Error(`Telegram rejected request (HTTP ${response.status})`);
}

