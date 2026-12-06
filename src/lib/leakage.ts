/**
 * Leakage estimator. Money is whole GBP; a blank input is null, which means
 * "not available" and never counts as 0. Profit, cash and time stay separate:
 * only the funding cost of released cash joins the annual benefit.
 */
export type Group = "P" | "C" | "T";
export type Case = 0 | 1 | 2;
export type LeakId =
  | "late" | "con" | "dup" | "rel" | "gap" | "cert" | "mon" | "cv" | "sq" | "cx"
  | "dd" | "bd" | "pr" | "sub" | "fee" | "ub" | "stk" | "reb";
export type InputId =
  | "turn" | "spend" | "bill" | "tgt" | "me" | "q" | "fund" | "day" | "cash"
  | "vars" | "contra" | "ret" | "od" | "unc" | "jobs" | "cvr" | "cis"
  | "dso" | "terms" | "bdw" | "rise" | "subs" | "cardv" | "crate" | "wip" | "wo" | "rebd";
/**
 * Which businesses a leak or figure is for. Core applies to every business; the others are switched
 * on for the businesses they fit.
 */
export type Pack = "core" | "construction" | "services" | "stock";
export const PACKS: { id: Exclude<Pack, "core">; label: string }[] = [
  { id: "services", label: "Professional services" },
  { id: "stock", label: "Stock and trade" },
  { id: "construction", label: "Construction" },
];
export type Inputs = Partial<Record<InputId, number | null>>;
export type ShareId = LeakId | "lost";
/** A share left blank in a case is null: the leak is not available in that case, never 0. */
export type ShareCases = [number | null, number | null, number | null];
export type Shares = Record<ShareId, ShareCases>;
export type Kind = "money" | "pct" | "num";

export type InputDef = { id: InputId; label: string; kind: Kind; pack: Pack };
export const inputDefs: InputDef[] = [
  { id: "turn", label: "Turnover a year", kind: "money", pack: "core" },
  { id: "spend", label: "Bought-in spend a year", kind: "money", pack: "core" },
  { id: "bill", label: "Days to bill after month end", kind: "num", pack: "core" },
  { id: "tgt", label: "Target days to bill", kind: "num", pack: "core" },
  { id: "dso", label: "Debtor days", kind: "num", pack: "core" },
  { id: "terms", label: "Payment terms, days", kind: "num", pack: "core" },
  { id: "bdw", label: "Bad debts written off a year", kind: "money", pack: "core" },
  { id: "rise", label: "Price rise due a year, %", kind: "pct", pack: "core" },
  { id: "subs", label: "Software and subscriptions a year", kind: "money", pack: "core" },
  { id: "cardv", label: "Card takings a year", kind: "money", pack: "core" },
  { id: "crate", label: "Card fees, % of takings", kind: "pct", pack: "core" },
  { id: "me", label: "Month-end staff days a month", kind: "num", pack: "core" },
  { id: "q", label: "Supplier queries, hours a week", kind: "num", pack: "core" },
  { id: "fund", label: "Funding cost, %", kind: "pct", pack: "core" },
  { id: "day", label: "Cost of a staff day", kind: "money", pack: "core" },
  { id: "cash", label: "Time counted as saving, %", kind: "pct", pack: "core" },
  { id: "wip", label: "Chargeable time a year, at rates", kind: "money", pack: "services" },
  { id: "wo", label: "Stock written off a year", kind: "money", pack: "stock" },
  { id: "rebd", label: "Supplier rebates due a year", kind: "money", pack: "stock" },
  { id: "vars", label: "Variations a year", kind: "money", pack: "construction" },
  { id: "contra", label: "Contra charges due", kind: "money", pack: "construction" },
  { id: "ret", label: "Retention held", kind: "money", pack: "construction" },
  { id: "od", label: "Retention overdue, %", kind: "pct", pack: "construction" },
  { id: "unc", label: "Uncertified over 30 days", kind: "money", pack: "construction" },
  { id: "jobs", label: "Live jobs", kind: "num", pack: "construction" },
  { id: "cvr", label: "CVR rework days, per job a month", kind: "num", pack: "construction" },
  { id: "cis", label: "CIS and pay fixes, hours a month", kind: "num", pack: "construction" },
];

export type LeakDef = {
  id: LeakId;
  group: Group;
  name: string;
  needs: InputId[];
  shares: { id: ShareId; label: string }[];
  action: string;
  pack: Pack;
};
export const leaks: LeakDef[] = [
  { id: "late", group: "P", pack: "construction", name: "Variations recorded late", needs: ["vars"], shares: [{ id: "late", label: "Share recorded late" }, { id: "lost", label: "Share of those lost" }], action: "Log variations daily from site and price them within 7 days." },
  { id: "con", group: "P", pack: "construction", name: "Contra charges missed", needs: ["contra"], shares: [{ id: "con", label: "Share missed" }], action: "Raise the contra charge when the fault is recorded." },
  { id: "dup", group: "P", pack: "core", name: "Overpayments (estimate)", needs: ["spend"], shares: [{ id: "dup", label: "Share overpaid" }], action: "Match order, receipt and invoice, and check for duplicates before paying." },
  { id: "bd", group: "P", pack: "core", name: "Bad debt", needs: ["bdw"], shares: [{ id: "bd", label: "Share avoidable" }], action: "Check credit before accepting work and stop supply at an agreed limit." },
  { id: "pr", group: "P", pack: "core", name: "Price rises not applied", needs: ["turn", "rise"], shares: [{ id: "pr", label: "Share not applied" }], action: "Put every price on a review date and apply rises on time." },
  { id: "sub", group: "P", pack: "core", name: "Unused subscriptions", needs: ["subs"], shares: [{ id: "sub", label: "Share unused" }], action: "List every subscription with an owner and cancel what nobody uses." },
  { id: "fee", group: "P", pack: "core", name: "Card and payment fees", needs: ["cardv", "crate"], shares: [{ id: "fee", label: "Share saved by renegotiating" }], action: "Benchmark the card rate each year and move customers to bank payment." },
  { id: "ub", group: "P", pack: "services", name: "Unbilled time", needs: ["wip"], shares: [{ id: "ub", label: "Share written off or never billed" }], action: "Record time daily and bill work in progress every month." },
  { id: "stk", group: "P", pack: "stock", name: "Stock write-offs", needs: ["wo"], shares: [{ id: "stk", label: "Share avoidable" }], action: "Order to demand, count often and sell slow lines early." },
  { id: "reb", group: "P", pack: "stock", name: "Supplier rebates not claimed", needs: ["rebd"], shares: [{ id: "reb", label: "Share not claimed" }], action: "Keep a rebate register with targets and claim dates." },
  { id: "rel", group: "C", pack: "construction", name: "Overdue retention", needs: ["ret", "od"], shares: [{ id: "rel", label: "Share released" }], action: "Keep a retention register with dates, documents and an owner." },
  { id: "gap", group: "C", pack: "core", name: "Slow billing", needs: ["turn", "bill", "tgt"], shares: [{ id: "gap", label: "Share of day gap closed" }], action: "Work to a billing calendar and collect evidence weekly." },
  { id: "dd", group: "C", pack: "core", name: "Debtor days over terms", needs: ["turn", "dso", "terms"], shares: [{ id: "dd", label: "Share of excess days closed" }], action: "Chase from the due date with a named owner, and invoice with clear terms." },
  { id: "cert", group: "C", pack: "construction", name: "Aged uncertified work", needs: ["unc"], shares: [{ id: "cert", label: "Share certified" }], action: "Chase weekly from a list with a reason and an owner." },
  { id: "mon", group: "T", pack: "core", name: "Month end", needs: ["me"], shares: [{ id: "mon", label: "Share avoidable" }], action: "Build accruals from orders and receipts, checked weekly." },
  { id: "cv", group: "T", pack: "construction", name: "CVR rework", needs: ["jobs", "cvr"], shares: [{ id: "cv", label: "Share avoidable" }], action: "Use one cost structure and cut-off for finance and the QS." },
  { id: "sq", group: "T", pack: "core", name: "Supplier queries", needs: ["q"], shares: [{ id: "sq", label: "Share avoidable" }], action: "Give suppliers payment status and one contact." },
  { id: "cx", group: "T", pack: "construction", name: "CIS and payroll fixes", needs: ["cis"], shares: [{ id: "cx", label: "Share avoidable" }], action: "Verify and check material splits before approval." },
];

/** Illustrative percentages, cautious / likely / best. The visitor can change them. */
export const defaultShares: Shares = {
  late: [15, 25, 35], lost: [5, 10, 15], con: [5, 10, 20], dup: [0.02, 0.05, 0.1],
  rel: [20, 40, 60], gap: [25, 50, 75], cert: [15, 30, 45],
  mon: [10, 20, 30], cv: [20, 40, 60], sq: [25, 50, 75], cx: [20, 40, 60],
  dd: [25, 50, 75], bd: [10, 25, 40], pr: [20, 40, 60], sub: [10, 20, 30], fee: [10, 20, 30],
  ub: [3, 5, 8], stk: [10, 25, 40], reb: [10, 25, 40],
};

/** Invented figures behind "Show an example": the construction firm the model was first built on. */
export const exampleInputs: Inputs = {
  turn: 60e6, spend: 38e6, bill: 10, tgt: 5, me: 30, q: 16, fund: 8, day: 250, cash: 25,
  vars: 3.6e6, contra: 4e5, ret: 1.9e6, od: 25, unc: 9e5, jobs: 14, cvr: 1, cis: 10,
};

export type Preset = { id: string; label: string; packs: Pack[]; inputs: Inputs };
/** Starting examples by kind of business, all invented. */
export const presets: Preset[] = [
  {
    id: "general",
    label: "A 5m business",
    packs: ["core"],
    inputs: {
      turn: 5e6, spend: 3e6, bill: 8, tgt: 3, dso: 52, terms: 30, bdw: 25e3, rise: 4, subs: 6e4,
      cardv: 1.5e6, crate: 1.5, me: 8, q: 6, fund: 8, day: 220, cash: 25,
    },
  },
  {
    id: "services",
    label: "A 3m professional services firm",
    packs: ["core", "services"],
    inputs: {
      turn: 3e6, spend: 6e5, bill: 10, tgt: 2, dso: 60, terms: 30, bdw: 15e3, rise: 5, subs: 9e4,
      cardv: 0, crate: 1.5, me: 6, q: 2, fund: 8, day: 300, cash: 25, wip: 2.4e6,
    },
  },
  {
    id: "construction",
    label: "A 60m construction firm",
    packs: ["core", "construction"],
    // The construction example of reference version 1, plus the figures every business has.
    inputs: { ...exampleInputs, dso: 58, terms: 45, bdw: 120e3, rise: 3, subs: 1.8e5, cardv: 0, crate: 1.5 },
  },
];

/** The measured total a leak is taken from: GBP for profit and cash, days a year for time. */
export function base(id: LeakId, d: Inputs): number | null {
  const def = leaks.find((l) => l.id === id)!;
  if (def.needs.some((k) => d[k] == null)) return null;
  const n = (k: InputId) => d[k] as number;
  switch (id) {
    case "late": return n("vars");
    case "con": return n("contra");
    case "dup": return n("spend");
    case "rel": return (n("ret") * n("od")) / 100;
    case "gap": return (n("turn") / 365) * Math.max(0, n("bill") - n("tgt"));
    case "cert": return n("unc");
    case "mon": return n("me") * 12;
    case "cv": return n("jobs") * n("cvr") * 12;
    case "sq": return (n("q") * 46) / 7.5;
    case "cx": return (n("cis") * 12) / 7.5;
    case "dd": return (n("turn") / 365) * Math.max(0, n("dso") - n("terms"));
    case "bd": return n("bdw");
    case "pr": return (n("turn") * n("rise")) / 100;
    case "sub": return n("subs");
    case "fee": return (n("cardv") * n("crate")) / 100;
    case "ub": return n("wip");
    case "stk": return n("wo");
    case "reb": return n("rebd");
  }
}

/** A leak's size in one case: GBP for profit and cash, days for time. */
export function size(id: LeakId, d: Inputs, s: Shares, c: Case): number | null {
  const b = base(id, d);
  const share = s[id][c];
  const lost = id === "late" ? s.lost[c] : 100;
  if (b === null || share == null || lost == null) return null;
  return b * (share / 100) * (lost / 100);
}

/** What the leak adds to the annual benefit, in GBP. */
export function benefit(id: LeakId, d: Inputs, s: Shares, c: Case): number | null {
  const v = size(id, d, s, c);
  const g = leaks.find((l) => l.id === id)!.group;
  if (v === null || g === "P") return v;
  if (g === "C") return d.fund == null ? null : (v * d.fund) / 100;
  return d.day == null || d.cash == null ? null : (v * d.day * d.cash) / 100;
}

/** The leaks for the packs switched on; core is always on. */
export const activeLeaks = (packs: readonly Pack[]) =>
  leaks.filter((l) => l.pack === "core" || packs.includes(l.pack));
export const activeInputs = (packs: readonly Pack[]) =>
  inputDefs.filter((d) => d.pack === "core" || packs.includes(d.pack));

export type Totals = Record<Group | "benefit", number | null> & { missing: string[] };

/** Totals over what is available; `missing` names every leak left out of the benefit. */
export function totals(d: Inputs, s: Shares, c: Case, packs: readonly Pack[]): Totals {
  const list = activeLeaks(packs);
  const sum = (v: (number | null)[]) => {
    const have = v.filter((x): x is number => x !== null);
    return have.length ? have.reduce((a, b) => a + b, 0) : null;
  };
  const by = (g: Group) => sum(list.filter((l) => l.group === g).map((l) => size(l.id, d, s, c)));
  return {
    P: by("P"),
    C: by("C"),
    T: by("T"),
    benefit: sum(list.map((l) => benefit(l.id, d, s, c))),
    missing: list.filter((l) => benefit(l.id, d, s, c) === null).map((l) => l.name),
  };
}

export type Step = { label: string; value: number };

/** The two steps of a one-share profit leak: the measured total, then the part that doesn't leak. */
const PROFIT_STEPS = {
  con: ["Contra charges due", "Raised"],
  dup: ["Bought-in spend", "Paid correctly"],
  bd: ["Bad debts written off", "Unavoidable"],
  pr: ["Price rises due", "Applied"],
  sub: ["Subscriptions", "Used"],
  fee: ["Card fees paid", "Not saved"],
  ub: ["Chargeable time", "Billed"],
  stk: ["Stock written off", "Unavoidable"],
  reb: ["Rebates due", "Claimed"],
} as const;
const CASH_START = {
  gap: "Cash tied up by late billing",
  dd: "Cash tied up past terms",
  cert: "Uncertified over 30 days",
} as const;

/** The lowest level: signed steps from the measured total to what counts. They sum to benefit(). */
export function steps(id: LeakId, d: Inputs, s: Shares, c: Case): Step[] | null {
  const b = base(id, d);
  const v = size(id, d, s, c);
  const n = benefit(id, d, s, c);
  if (b === null || v === null || n === null) return null;
  const def = leaks.find((l) => l.id === id)!;
  if (id === "late") {
    const late = b * ((s.late[c] as number) / 100);
    return [
      { label: "All variations", value: b },
      { label: "Recorded on time", value: late - b },
      { label: "Late but recovered", value: v - late },
    ];
  }
  if (def.group === "P") {
    const [start, kept] = PROFIT_STEPS[id as keyof typeof PROFIT_STEPS];
    return [{ label: start, value: b }, { label: kept, value: v - b }];
  }
  if (def.group === "C") {
    const start: Step[] =
      id === "rel"
        ? [{ label: "Retention held", value: d.ret as number }, { label: "Not yet overdue", value: b - (d.ret as number) }]
        : [{ label: CASH_START[id as keyof typeof CASH_START], value: b }];
    return [...start, { label: "Not freed yet", value: v - b }, { label: "Cash, shown separately", value: n - v }];
  }
  const day = d.day as number;
  return [
    { label: "Total time, at cost", value: b * day },
    { label: "Needed anyway", value: (v - b) * day },
    { label: "Kept as capacity", value: n - v * day },
  ];
}

/**
 * Reads a typed figure by its kind. Money accepts 60m, 60,000k or 60,000,000; a percentage may end in
 * one %; commas only as thousands separators. Returns null for blank and undefined for anything that
 * isn't a valid non-negative figure of that kind.
 */
export function parseFigure(text: string, kind: Kind): number | null | undefined {
  let t = text.replace(/\s/g, "").toLowerCase();
  if (t === "") return null;
  if (kind === "pct" && t.endsWith("%")) t = t.slice(0, -1);
  const m = /^(\d{1,3}(?:,\d{3})+|\d+)?(\.\d+)?([km]?)$/.exec(t);
  if (!m || (!m[1] && !m[2]) || (m[3] && kind !== "money")) return undefined;
  const scale = m[3] === "m" ? 1e6 : m[3] === "k" ? 1e3 : 1;
  const raw = Number(`${(m[1] ?? "0").replace(/,/g, "")}${m[2] ?? ""}`);
  const v = Math.round(raw * scale * 1e6) / 1e6;
  if (!Number.isFinite(v) || v > 1e12 || (kind === "pct" && v > 100)) return undefined;
  return v;
}

/** Why a case's share can't be used: cautious must not exceed likely, nor likely best. */
export function shareOrderProblem(cases: ShareCases): string | null {
  const [a, b, c] = cases;
  if (a != null && b != null && a > b) return "Cautious can't be above likely";
  if (b != null && c != null && b > c) return "Likely can't be above best";
  if (a != null && c != null && a > c) return "Cautious can't be above best";
  return null;
}

/** GBP as thousands with a k suffix, negatives in brackets. */
export function formatK(v: number): string {
  const k = Math.abs(v) / 1000;
  const t = `${k.toLocaleString("en-GB", { maximumFractionDigits: k > 0 && k < 9.95 ? 1 : 0 })}k`;
  return v < 0 && t !== "0k" ? `(${t})` : t;
}

/** How an input reads once the visitor leaves the box: exact, so nothing is lost to rounding. */
export function formatInput(v: number | null | undefined, kind: Kind): string {
  if (v == null) return "";
  return kind === "money"
    ? `${(v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 6 })}k`
    : v.toLocaleString("en-GB", { maximumFractionDigits: 6 });
}
