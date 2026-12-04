// Sucht das Schwester-Repo trading (git/trading-monitor + git/trading nebeneinander) nach oben ab.
// Nicht fest "drei Ebenen hoch": aus einem Worktree (.claude/worktrees/<name>) läge das daneben.
const fs = require("fs");
const path = require("path");

module.exports = function findTradingRepo(from = __dirname) {
  for (let dir = from; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const p = path.join(dir, "trading");
    if (fs.existsSync(path.join(p, "handbuch.md"))) return p;
  }
  return null;
};
