// UserPromptSubmit-Hook: blendet zu Fachbegriffen (DOB, LS, TS1.1, range.low …) die passenden Abschnitte
// aus dem trading-Repo ein, damit Agenten entschiedene Regeln nachlesen statt Philip erneut zu fragen.
// Suche und Trigger-Liste leben in trading/scripts/search-rules.mjs (eine Quelle für beide Repos).
const { execFileSync } = require("child_process");
const path = require("path");
const findTradingRepo = require("./find-trading-repo.cjs");

let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", () => {
  const repo = findTradingRepo();
  if (!repo) process.exit(0);
  try {
    process.stdout.write(
      execFileSync("node", [path.join(repo, "scripts", "search-rules.mjs"), "--hook"], { input, encoding: "utf8", timeout: 5000 }),
    );
  } catch {
    // Nachschlagen ist Hilfe, kein Gate: ein Fehler darf nie den Prompt blockieren.
  }
});
