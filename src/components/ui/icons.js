// Einzige Icon-Quelle der App: Komponenten nennen nur einen Namen aus dieser Liste, nie ein
// Emoji, Unicode-Zeichen oder Inline-SVG. Glyphen in Fließtext, Telegram-Texten und Chart-Canvas-
// Markern bleiben Text, dort lässt sich keine Komponente rendern.
import {
  Ban, Bell, BookOpen, Bug, ChartColumn, ChartColumnStacked, Check, ChevronLeft, ChevronRight, ChevronsLeft,
  ChevronsRight, CircleAlert, CirclePlus, ClipboardList, Clock, Copy, Flag, Hand, Highlighter, Landmark,
  LayoutDashboard, Lightbulb, ListChecks, Radar, Link, Lock, LockOpen, MoveVertical, Newspaper, Pencil, Pin, Palette, RefreshCw,
  RotateCcw, Ruler, ScrollText, Search, Settings, SkipBack, SkipForward, Skull, Star, Target, Trash2, TrendingDown,
  TrendingUp, TriangleAlert, X, Zap,
} from "lucide-vue-next";

export const ICONS = {
  // Seiten (Navigationsleiste)
  dashboard: LayoutDashboard, protokoll: ScrollText, statistik: ChartColumn, "dob-statistik": ChartColumnStacked,
  alarme: Bell, handelszeiten: Clock, konten: Landmark, mmt: Zap, "setup-regeln": ListChecks, "algo-watcher": Radar, "chart-debugger": Bug, "lib-doku": BookOpen,
  // Aktionen
  close: X, trash: Trash2, edit: Pencil, search: Search, settings: Settings, refresh: RefreshCw, reset: RotateCcw,
  copy: Copy, list: ClipboardList, link: Link, lock: Lock, unlock: LockOpen, move: MoveVertical, split: CirclePlus,
  prev: ChevronLeft, next: ChevronRight, "jump-prev": ChevronsLeft, "jump-next": ChevronsRight, chevron: ChevronRight,
  replay: SkipBack, step: SkipForward, hand: Hand, ruler: Ruler, drawings: Highlighter, palette: Palette, news: Newspaper, clock: Clock,
  bank: Landmark, pin: Pin, flag: Flag, star: Star,
  // Fachliche Kategorien und Zustände
  long: TrendingUp, short: TrendingDown, confirmation: Check, check: Check, confluence: Lightbulb,
  "anti-confluence": Skull, target: Target, invalidation: Ban, warning: TriangleAlert, blocked: CircleAlert,
  alert: Bell,
};
