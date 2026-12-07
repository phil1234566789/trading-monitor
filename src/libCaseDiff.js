// Kurze Text-Differenz IST/SOLL eines roten Lib-Falls (IST = erwarteter Fall auf main, SOLL = Lib dieses Stands) (#/lib-dokumentation). show formatiert wie die Seite (Zeiten in Berlin).
const isRecord = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

export function caseDiff(expected, actual, show = JSON.stringify) {
  const field = (k, v) => show({ [k]: v }).slice(JSON.stringify(k).length + 2, -1);
  const pair = (s, t) => (isRecord(s) && isRecord(t)
    ? [...new Set([...Object.keys(s), ...Object.keys(t)])].filter((k) => field(k, s[k]) !== field(k, t[k]))
      .map((k) => `${k} IST ${field(k, s[k])} · SOLL ${field(k, t[k])}`).join('; ')
    : `IST ${show(s)} · SOLL ${show(t)}`);
  if (!Array.isArray(expected) || !Array.isArray(actual)) return [pair(expected, actual)];
  const lines = [];
  for (let i = 0; i < Math.max(expected.length, actual.length); i++) {
    if (i >= actual.length) lines.push(`#${i + 1} fehlt: ${show(expected[i])}`);
    else if (i >= expected.length) lines.push(`#${i + 1} zusätzlich: ${show(actual[i])}`);
    else if (show(expected[i]) !== show(actual[i])) lines.push(`#${i + 1}: ${pair(expected[i], actual[i])}`);
  }
  return lines;
}
