// UserPromptSubmit-Hook: blendet zu Fachbegriffen (DOB, LS, TS1.1, range.low …) die passenden Abschnitte
// aus dem trading-Repo ein, damit Agenten entschiedene Regeln nachlesen statt Philip erneut zu fragen.
// Suche und Trigger-Liste leben in trading/scripts/search-rules.mjs (eine Quelle für beide Repos).
// Das trading-Repo wird nach oben gesucht statt fest drei Ebenen hoch, weil Worktrees tiefer liegen.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function findScript() {
  for (let dir = __dirname; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const p = path.join(dir, "trading", "scripts", "search-rules.mjs");
    if (fs.existsSync(p)) return p;
  }
  return null;
}

let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  const script = findScript();
  if (!script) process.exit(0);
  try {
    process.stdout.write(execFileSync("node", [script, "--hook"], { input, encoding: "utf8", timeout: 5000 }));
  } catch {
    // Nachschlagen ist Hilfe, kein Gate: ein Fehler darf nie den Prompt blockieren.
  }
});
