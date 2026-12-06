/**
 * Leakage estimator. Money is whole GBP; a blank input is null, which means
 * "not available" and never counts as 0. Profit, cash and time stay separate:
 * only the funding cost of released cash joins the annual benefit.
 */
export type Group = "P" | "C" | "T";
export type Case = 0 | 1 | 2;
export type LeakId = "late" | "con" | "dup" | "rel" | "gap" | "cert" | "mon" | "cv" | "sq" | "cx";
export type InputId =
  | "turn" | "spend" | "bill" | "tgt" | "me" | "q" | "fund" | "day" | "cash"
  | "vars" | "contra" | "ret" | "od" | "unc" | "jobs" | "cvr" | "cis";
export type Inputs = Partial<Record<InputId, number | null>>;
export type ShareId = LeakId | "lost";
/** A share left blank in a case is null: the leak is not available in that case, never 0. */
export type ShareCases = [number | null, number | null, number | null];
export type Shares = Record<ShareId, ShareCases>;
export type Kind = "money" | "pct" | "num";

export type InputDef = { id: InputId; label: string; kind: Kind; construction?: boolean };
export const inputDefs: InputDef[] = [
  { id: "turn", label: "Turnover a year", kind: "money" },
  { id: "spend", label: "Bought-in spend a year", kind: "money" },
  { id: "bill", label: "Days to bill after month end", kind: "num" },
  { id: "tgt", label: "Target days to bill", kind: "num" },
  { id: "me", label: "Month-end staff days a month", kind: "num" },
  { id: "q", label: "Supplier queries, hours a week", kind: "num" },
  { id: "fund", label: "Funding cost, %", kind: "pct" },
  { id: "day", label: "Cost of a staff day", kind: "money" },
  { id: "cash", label: "Time counted as saving, %", kind: "pct" },
  { id: "vars", label: "Variations a year", kind: "money", construction: true },
  { id: "contra", label: "Contra charges due", kind: "money", construction: true },
  { id: "ret", label: "Retention held", kind: "money", construction: true },
  { id: "od", label: "Retention overdue, %", kind: "pct", construction: true },
  { id: "unc", label: "Uncertified over 30 days", kind: "money", construction: true },
  { id: "jobs", label: "Live jobs", kind: "num", construction: true },
  { id: "cvr", label: "CVR rework days, per job a month", kind: "num", construction: true },
  { id: "cis", label: "CIS and pay fixes, hours a month", kind: "num", construction: true },
];

export type LeakDef = {
  id: LeakId;
  group: Group;
  name: string;
  needs: InputId[];
  shares: { id: ShareId; label: string }[];
  action: string;
  construction?: boolean;
};
export const leaks: LeakDef[] = [
  { id: "late", group: "P", name: "Variations recorded late", needs: ["vars"], construction: true, shares: [{ id: "late", label: "Share recorded late" }, { id: "lost", label: "Share of those lost" }], action: "Log variations daily from site and price them within 7 days." },
  { id: "con", group: "P", name: "Contra charges missed", needs: ["contra"], construction: true, shares: [{ id: "con", label: "Share missed" }], action: "Raise the contra charge when the fault is recorded." },
  { id: "dup", group: "P", name: "Overpayments (estimate)", needs: ["spend"], shares: [{ id: "dup", label: "Share overpaid" }], action: "Match order, receipt and invoice, and check for duplicates before paying." },
  { id: "rel", group: "C", name: "Overdue retention", needs: ["ret", "od"], construction: true, shares: [{ id: "rel", label: "Share released" }], action: "Keep a retention register with dates, documents and an owner." },
  { id: "gap", group: "C", name: "Slow billing", needs: ["turn", "bill", "tgt"], shares: [{ id: "gap", label: "Share of day gap closed" }], action: "Work to a billing calendar and collect evidence weekly." },
  { id: "cert", group: "C", name: "Aged uncertified work", needs: ["unc"], construction: true, shares: [{ id: "cert", label: "Share certified" }], action: "Chase weekly from a list with a reason and an owner." },
  { id: "mon", group: "T", name: "Month end", needs: ["me"], shares: [{ id: "mon", label: "Share avoidable" }], action: "Build accruals from orders and receipts, checked weekly." },
  { id: "cv", group: "T", name: "CVR rework", needs: ["jobs", "cvr"], construction: true, shares: [{ id: "cv", label: "Share avoidable" }], action: "Use one cost structure and cut-off for finance and the QS." },
  { id: "sq", group: "T", name: "Supplier queries", needs: ["q"], shares: [{ id: "sq", label: "Share avoidable" }], action: "Give suppliers payment status and one contact." },
  { id: "cx", group: "T", name: "CIS and payroll fixes", needs: ["cis"], construction: true, shares: [{ id: "cx", label: "Share avoidable" }], action: "Verify and check material splits before approval." },
];

/** Illustrative percentages, cautious / likely / best. The visitor can change them. */
export const defaultShares: Shares = {
  late: [15, 25, 35], lost: [5, 10, 15], con: [5, 10, 20], dup: [0.02, 0.05, 0.1],
  rel: [20, 40, 60], gap: [25, 50, 75], cert: [15, 30, 45],
  mon: [10, 20, 30], cv: [20, 40, 60], sq: [25, 50, 75], cx: [20, 40, 60],
};

/** Invented figures behind "Show an example". */
export const exampleInputs: Inputs = {
  turn: 60e6, spend: 38e6, bill: 10, tgt: 5, me: 30, q: 16, fund: 8, day: 250, cash: 25,
  vars: 3.6e6, contra: 4e5, ret: 1.9e6, od: 25, unc: 9e5, jobs: 14, cvr: 1, cis: 10,
};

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

export const activeLeaks = (construction: boolean) =>
  leaks.filter((l) => construction || !l.construction);

export type Totals = Record<Group | "benefit", number | null> & { missing: string[] };

/** Totals over what is available; `missing` names every leak left out of the benefit. */
export function totals(d: Inputs, s: Shares, c: Case, construction: boolean): Totals {
  const list = activeLeaks(construction);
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
  if (def.group === "P")
    return id === "con"
      ? [{ label: "Contra charges due", value: b }, { label: "Raised", value: v - b }]
      : [{ label: "Bought-in spend", value: b }, { label: "Paid correctly", value: v - b }];
  if (def.group === "C") {
    const start: Step[] =
      id === "rel"
        ? [{ label: "Retention held", value: d.ret as number }, { label: "Not yet overdue", value: b - (d.ret as number) }]
        : [{ label: id === "gap" ? "Cash tied up by late billing" : "Uncertified over 30 days", value: b }];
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
