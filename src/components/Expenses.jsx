import React, { useCallback, useEffect, useMemo, useState } from "react";
import EditIcon from "@mui/icons-material/Edit";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Checkbox } from "@mui/material";
import "../Styles/App.css";

const RENT_BILL = {
  type: "🏠",
  name: "Rent",
  amount: 1898,
  due: "1st",
  category: "rent",
};

const BRANDITSCAN_BILL = {
  type: "💻",
  name: "BranditScan",
  amount: 69,
  due: "1st",
  category: "subs",
};

const CRUNCHYROLL_BILL = {
  type: "📺",
  name: "Crunchyroll",
  amount: 9.99,
  due: "12th",
  category: "subs",
};

const HEROKU_BILL = {
  type: "💻",
  name: "Heroku",
  amount: 40,
  due: "1st",
  category: "subs",
};

const STATIC_BILLS = [
  RENT_BILL,
  BRANDITSCAN_BILL,
  CRUNCHYROLL_BILL,
  HEROKU_BILL,
];
const DEFAULT_BILLS = [...STATIC_BILLS];

const API_URL = "/.netlify/functions/bills";

const PAID_STORAGE_KEY = "paidBillsByName";
const LEGACY_DONE_ROWS_KEY = "doneRows";
const NOTES_STORAGE_KEY = "billNotesByName";
const KIA_GEICO_STORAGE_KEY = "kiaGeicoEstimate";

const CATEGORY_STYLES = {
  rent: {
    card: "bg-gradient-to-br from-violet-600/30 via-blue-600/20 to-slate-900/90 border-violet-400/50 hover:border-violet-300/80 text-left",
    badge: "bg-violet-500/25 text-violet-200 border-violet-400/30",
    editActive: "bg-violet-500/30 border-violet-300 text-violet-200",
    noteBorder: "border-violet-400/25",
    focusRing: "focus:border-violet-300",
    summary:
      "bg-gradient-to-br from-violet-600/30 via-blue-600/20 to-slate-900/90 border-violet-400/50 text-violet-200",
  },
  kia_geico: {
    card: "bg-gradient-to-br from-amber-500/30 via-red-500/20 to-slate-900/90 border-amber-400/50 hover:border-amber-300/80",
    badge: "bg-amber-500/25 text-amber-200 border-amber-400/30",
    editActive: "bg-amber-500/30 border-amber-300 text-amber-200",
    noteBorder: "border-amber-400/25",
    focusRing: "focus:border-amber-300",
    summary:
      "bg-gradient-to-br from-amber-500/30 via-red-500/20 to-slate-900/90 border-amber-400/50 text-amber-200",
  },
  subs: {
    card: "bg-gradient-to-br from-emerald-500/25 via-cyan-500/20 to-slate-900/90 border-teal-400/50 hover:border-teal-300/80 text-left",
    badge: "bg-teal-500/25 text-teal-200 border-teal-400/30",
    editActive: "bg-teal-500/30 border-teal-300 text-teal-200",
    noteBorder: "border-teal-400/25",
    focusRing: "focus:border-teal-300",
    summary:
      "bg-gradient-to-br from-emerald-500/25 via-cyan-500/20 to-slate-900/90 border-teal-400/50 text-teal-200",
  },
};

const getCategoryStyle = (category) => {
  const key = String(category || "subs").toLowerCase();
  if (CATEGORY_STYLES[key]) return CATEGORY_STYLES[key];
  if (key.includes("rent")) return CATEGORY_STYLES.rent;
  if (key.includes("kia") || key.includes("geico") || key.includes("car")) {
    return CATEGORY_STYLES.kia_geico;
  }
  return CATEGORY_STYLES.subs;
};

const normalizeBillKey = (name) =>
  String(name || "")
    .trim()
    .toLowerCase();

const parseFiniteNumber = (val) => {
  if (val === undefined || val === null || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
};

const formatMoney = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return "$0";
  return `$${Number.isInteger(num) ? num : num.toFixed(2).replace(/\.00$/, "")}`;
};

const parseScheduledObject = (raw) => {
  if (!raw) return null;
  if (typeof raw === "object" && !Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : null;
    } catch {
      return null;
    }
  }
  return null;
};

const parseRecentEmails = (raw) => {
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.slice(0, 3).map((item) => {
    const snippet = String(item?.snippet || "").trim();
    const fullBody = String(item?.fullBody || item?.body || snippet).trim();
    return {
      subject: String(item?.subject || "(No subject)").trim(),
      date: String(item?.date || "").trim(),
      amount: parseFiniteNumber(item?.amount),
      snippet,
      fullBody,
    };
  });
};

const getBillPayDetails = (bill) => {
  const baseAmount = parseFiniteNumber(bill?.amount) ?? 0;
  const explicitMin = [bill?.minDue, bill?.minimumDue, bill?.minPayment]
    .map(parseFiniteNumber)
    .find((v) => v !== null);

  const explicitBalance = [
    bill?.fullBalance,
    bill?.balance,
    bill?.statementBalance,
  ]
    .map(parseFiniteNumber)
    .find((v) => v !== null);

  const payAmount = explicitMin !== undefined ? explicitMin : baseAmount;
  const fullBalance =
    explicitBalance !== undefined ? explicitBalance : baseAmount;

  const schedObj = parseScheduledObject(bill?.scheduledPayment);
  const scheduledAmount = [schedObj?.amount, bill?.scheduledAmount]
    .map(parseFiniteNumber)
    .find((v) => v !== null && v > 0);
  const scheduledDate = String(
    schedObj?.date || bill?.scheduledDate || "",
  ).trim();
  const scheduledConfirmation = String(
    schedObj?.confirmation || bill?.scheduledConfirmation || "",
  ).trim();

  // Only show the scheduled badge when a scheduled date is actually present
  const hasScheduled = Boolean(scheduledDate);

  let scheduledLabel = "";
  if (hasScheduled) {
    const amountPart =
      scheduledAmount !== null ? ` ${formatMoney(scheduledAmount)}` : "";
    scheduledLabel = `Scheduled${amountPart} (${scheduledDate})`;
  }

  return {
    payAmount,
    fullBalance,
    hasSeparateMin: fullBalance > payAmount,
    dueLabel: bill?.minDueDate || bill?.dueDate || bill?.due || "",
    hasScheduled,
    scheduledLabel,
    scheduledConfirmation,
    recentEmails: parseRecentEmails(
      bill?.recentEmails || bill?.emailHistory || bill?.emails,
    ),
  };
};

const mergeWithRent = (incomingBills) => {
  const map = new Map();

  for (const staticBill of STATIC_BILLS) {
    map.set(normalizeBillKey(staticBill.name), { ...staticBill });
  }

  if (Array.isArray(incomingBills)) {
    for (const bill of incomingBills) {
      if (!bill?.name) continue;
      const trimmedName = String(bill.name).trim();
      const key = normalizeBillKey(trimmedName);
      const existing = map.get(key) || {};
      const isStatic = Boolean(
        existing.name &&
        STATIC_BILLS.some((s) => normalizeBillKey(s.name) === key),
      );

      map.set(key, {
        ...existing,
        ...bill,
        type: bill.type || existing.type || "💳",
        name: isStatic ? existing.name : trimmedName,
        amount: isStatic
          ? existing.amount
          : Number.isFinite(Number(bill.amount))
            ? Number(bill.amount)
            : (existing.amount ?? 0),
        due: isStatic ? existing.due : bill.due || existing.due || "",
        category: isStatic
          ? existing.category
          : String(bill.category || existing.category || "subs").toLowerCase(),
        recentEmails:
          bill.recentEmails ?? bill.emailHistory ?? existing.recentEmails ?? [],
      });
    }
  }

  return Array.from(map.values());
};

const loadPaidMap = () => {
  try {
    const rawPaid = JSON.parse(localStorage.getItem(PAID_STORAGE_KEY));
    if (rawPaid && typeof rawPaid === "object" && !Array.isArray(rawPaid)) {
      return rawPaid;
    }

    const legacyRows = JSON.parse(localStorage.getItem(LEGACY_DONE_ROWS_KEY));
    if (Array.isArray(legacyRows) && legacyRows.includes(0)) {
      return { [normalizeBillKey(RENT_BILL.name)]: true };
    }
    return {};
  } catch {
    return {};
  }
};

const loadNotesMap = () => {
  try {
    const rawNotes = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY));
    return rawNotes && typeof rawNotes === "object" && !Array.isArray(rawNotes)
      ? rawNotes
      : {};
  } catch {
    return {};
  }
};

const loadKiaGeicoInput = () => {
  try {
    const saved = localStorage.getItem(KIA_GEICO_STORAGE_KEY);
    return saved !== null ? saved : "900";
  } catch {
    return "900";
  }
};

const Expenses = () => {
  const [bills, setBills] = useState(DEFAULT_BILLS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [paidByBill, setPaidByBill] = useState(loadPaidMap);
  const [notesByBill, setNotesByBill] = useState(loadNotesMap);
  const [kiaGeicoInput, setKiaGeicoInput] = useState(loadKiaGeicoInput);
  const [openNotesByBill, setOpenNotesByBill] = useState(() => {
    const initialNotes = loadNotesMap();
    const initialOpen = {};
    for (const [k, v] of Object.entries(initialNotes)) {
      if (String(v || "").trim()) initialOpen[k] = true;
    }
    return initialOpen;
  });
  const [openHistoryByBill, setOpenHistoryByBill] = useState({});
  const [expandedEmailById, setExpandedEmailById] = useState({});

  useEffect(() => {
    try {
      localStorage.setItem(PAID_STORAGE_KEY, JSON.stringify(paidByBill));
    } catch {
      // Ignore storage quota errors
    }
  }, [paidByBill]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notesByBill));
    } catch {
      // Ignore storage quota errors
    }
  }, [notesByBill]);

  useEffect(() => {
    try {
      localStorage.setItem(KIA_GEICO_STORAGE_KEY, kiaGeicoInput);
    } catch {
      // Ignore storage quota errors
    }
  }, [kiaGeicoInput]);

  const fetchBills = useCallback(async () => {
    if (!API_URL) return;
    setIsSyncing(true);
    try {
      const separator = API_URL.includes("?") ? "&" : "?";
      const res = await fetch(`${API_URL}${separator}t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data?.bills)) {
        setBills(mergeWithRent(data.bills));
      }
      if (data?.updatedAt) {
        setLastUpdated(data.updatedAt);
      }
    } catch (err) {
      console.warn("Failed to fetch bills from hub:", err);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    fetchBills();
    if (!API_URL) return;

    const intervalId = setInterval(fetchBills, 2 * 60 * 1000);
    const handleFocus = () => fetchBills();
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchBills]);

  const togglePaid = (billName) => {
    const key = normalizeBillKey(billName);
    setPaidByBill((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const toggleNoteDropdown = (billName) => {
    const key = normalizeBillKey(billName);
    setOpenNotesByBill((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const toggleHistoryDropdown = (billName) => {
    const key = normalizeBillKey(billName);
    setOpenHistoryByBill((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const toggleExpandEmail = (emailId) => {
    setExpandedEmailById((prev) => ({
      ...prev,
      [emailId]: !prev[emailId],
    }));
  };

  const handleNoteChange = (billName, value) => {
    const key = normalizeBillKey(billName);
    setNotesByBill((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const kiaGeicoManualAmount = useMemo(() => {
    const parsed = parseFloat(kiaGeicoInput);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [kiaGeicoInput]);

  const totals = useMemo(() => {
    const base = bills.reduce(
      (acc, bill) => {
        const { payAmount } = getBillPayDetails(bill);
        if (bill.category === "kia_geico") acc.sheetKiaGeico += payAmount;
        else if (bill.category === "rent") acc.rent += payAmount;
        else acc.subs += payAmount;
        return acc;
      },
      { sheetKiaGeico: 0, rent: 0, subs: 0 },
    );

    const kiaGeico =
      base.sheetKiaGeico > 0 ? base.sheetKiaGeico : kiaGeicoManualAmount;
    const total = base.rent + kiaGeico + base.subs;

    return {
      kiaGeico,
      rent: base.rent,
      subs: base.subs,
      total,
    };
  }, [bills, kiaGeicoManualAmount]);

  return (
    <div className="w-full min-w-0">
      <h1 className="mb-4 text-center text-3xl font-bold text-white">Bills</h1>

      <div className="mb-5 flex flex-wrap items-center justify-center gap-3 text-xs text-white/85 sm:text-sm">
        {API_URL && (
          <button
            type="button"
            onClick={fetchBills}
            disabled={isSyncing}
            className="rounded-lg border border-white/30 bg-gradient-to-br from-indigo-500/35 to-teal-500/30 px-3.5 py-1.5 text-sm font-medium text-white transition hover:from-indigo-500/55 hover:to-teal-500/45 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSyncing ? "Syncing..." : "Refresh"}
          </button>
        )}
        {lastUpdated && (
          <span>Synced: {new Date(lastUpdated).toLocaleTimeString()}</span>
        )}
      </div>

      <div className="mx-auto mb-6 flex w-full max-w-2xl min-w-0 flex-col gap-3.5 sm:gap-4">
        {bills.map((bill, index) => {
          const key = normalizeBillKey(bill.name);
          const isPaid = Boolean(paidByBill[key]);
          const noteValue = notesByBill[key] ?? "";
          const hasNote = Boolean(noteValue.trim());
          const isNoteOpen = Boolean(openNotesByBill[key]);
          const isHistoryOpen = Boolean(openHistoryByBill[key]);
          const style = getCategoryStyle(bill.category);
          const {
            payAmount,
            fullBalance,
            hasSeparateMin,
            dueLabel,
            hasScheduled,
            scheduledLabel,
            scheduledConfirmation,
            recentEmails,
          } = getBillPayDetails(bill);

          return (
            <article
              key={`${key}-${index}`}
              className={`flex w-full min-w-0 flex-col gap-3 rounded-2xl border p-3.5 shadow-lg transition duration-150 hover:-translate-y-0.5 sm:p-5 ${
                isPaid ? "bg-slate-900/80 opacity-75" : style.card
              }`}
            >
              <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                {/* Top/Left: Icon + Bill Title + Badges */}
                <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/30 text-lg leading-none sm:h-11 sm:w-11 sm:text-xl"
                    aria-hidden="true"
                  >
                    {bill.type}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2
                      className={`break-words text-base font-semibold leading-snug text-white sm:truncate sm:text-lg ${
                        isPaid ? "strike" : ""
                      }`}
                    >
                      {bill.name}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-white/75 sm:gap-2 sm:text-xs">
                      <span>
                        {dueLabel ? `Due ${dueLabel}` : "Due date TBD"}
                      </span>
                      {bill.category && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:text-[11px] ${style.badge}`}
                        >
                          {bill.category}
                        </span>
                      )}
                      {hasScheduled && (
                        <span
                          title={
                            scheduledConfirmation
                              ? `Confirmation: ${scheduledConfirmation}`
                              : undefined
                          }
                          className="rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 sm:text-[11px]"
                        >
                          {scheduledConfirmation
                            ? `${scheduledLabel} • #${scheduledConfirmation}`
                            : scheduledLabel}
                        </span>
                      )}
                      {hasNote && !isNoteOpen && (
                        <span className="italic text-white/80">• Has note</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom on Mobile / Right on Desktop: Actions + Amount */}
                <div className="flex w-full items-center justify-between border-t border-white/10 pt-2.5 sm:w-auto sm:shrink-0 sm:flex-col sm:items-end sm:justify-center sm:gap-1 sm:border-t-0 sm:pt-0">
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    <Checkbox
                      checked={isPaid}
                      onChange={() => togglePaid(bill.name)}
                      inputProps={{ "aria-label": `Mark ${bill.name} as paid` }}
                      sx={{ color: "white", padding: "3px" }}
                      size="small"
                    />

                    <button
                      type="button"
                      onClick={() => toggleNoteDropdown(bill.name)}
                      aria-expanded={isNoteOpen}
                      aria-label={`${isNoteOpen ? "Hide" : "Edit"} notes for ${bill.name}`}
                      title={isNoteOpen ? "Hide notes" : "Edit notes"}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition sm:h-8 sm:w-8 ${
                        isNoteOpen || hasNote
                          ? style.editActive
                          : "border-white/25 bg-black/30 text-white hover:border-white/50 hover:bg-white/15"
                      }`}
                    >
                      <EditIcon fontSize="small" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleHistoryDropdown(bill.name)}
                      aria-expanded={isHistoryOpen}
                      aria-label={`${isHistoryOpen ? "Hide" : "Show"} last 3 emails for ${bill.name}`}
                      title={
                        isHistoryOpen
                          ? "Hide last 3 emails"
                          : "Last 3 email summaries"
                      }
                      className={`inline-flex h-7 items-center gap-0.5 rounded-lg border px-2 text-xs font-medium transition sm:h-8 ${
                        isHistoryOpen
                          ? style.editActive
                          : "border-white/25 bg-black/30 text-white hover:border-white/50 hover:bg-white/15"
                      }`}
                    >
                      <span>Emails</span>
                      <ExpandMoreIcon
                        fontSize="small"
                        className={`transition-transform duration-150 ${
                          isHistoryOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-baseline gap-1.5 whitespace-nowrap sm:mt-1">
                    {hasSeparateMin && (
                      <span className="text-[11px] font-medium text-gray-400 sm:text-xs">
                        ({formatMoney(fullBalance)} bal)
                      </span>
                    )}
                    <span
                      className={`text-lg font-bold text-white sm:text-xl ${
                        isPaid ? "strike" : ""
                      }`}
                    >
                      {formatMoney(payAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {isHistoryOpen && (
                <div
                  className={`flex w-full min-w-0 flex-col gap-2 border-t pt-3 ${style.noteBorder}`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                      Recent Email Summaries (Up to 3)
                    </span>
                    <span className="shrink-0 text-[11px] text-white/55">
                      {recentEmails.length} shown
                    </span>
                  </div>

                  {recentEmails.length > 0 ? (
                    <ul className="flex w-full min-w-0 flex-col gap-2">
                      {recentEmails.map((entry, idx) => {
                        const emailId = `${key}-email-${idx}`;
                        const isExpanded = Boolean(expandedEmailById[emailId]);
                        const bodyToShow = isExpanded
                          ? entry.fullBody || entry.snippet
                          : entry.snippet;

                        return (
                          <li
                            key={emailId}
                            className="w-full min-w-0 rounded-xl border border-white/15 bg-black/40 p-3 text-xs text-white/90"
                          >
                            <button
                              type="button"
                              onClick={() => toggleExpandEmail(emailId)}
                              aria-expanded={isExpanded}
                              className="flex w-full min-w-0 items-start justify-between gap-2 text-left"
                            >
                              <span className="min-w-0 flex-1 break-words font-semibold text-white">
                                {entry.subject}
                              </span>
                              <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-white/70">
                                {entry.amount !== null && (
                                  <span className="font-semibold text-emerald-300">
                                    {formatMoney(entry.amount)}
                                  </span>
                                )}
                                {entry.date && <span>{entry.date}</span>}
                                <ExpandMoreIcon
                                  fontSize="small"
                                  className={`transition-transform duration-150 ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                />
                              </div>
                            </button>

                            {bodyToShow && (
                              <div
                                className={`mt-2 w-full break-words text-[11px] leading-relaxed text-white/75 ${
                                  isExpanded
                                    ? "max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-black/45 p-2.5 text-white/85"
                                    : ""
                                }`}
                              >
                                {bodyToShow}
                              </div>
                            )}

                            <div className="mt-1.5 flex justify-end">
                              <button
                                type="button"
                                onClick={() => toggleExpandEmail(emailId)}
                                className="text-[11px] font-medium text-teal-300 hover:text-teal-200"
                              >
                                {isExpanded
                                  ? "Collapse email"
                                  : "Read full email"}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-white/65">
                      No synced email history available for {bill.name} yet.
                    </p>
                  )}
                </div>
              )}

              {isNoteOpen && (
                <div
                  className={`flex w-full min-w-0 flex-col gap-1.5 border-t pt-3 ${style.noteBorder}`}
                >
                  <label
                    htmlFor={`note-${key}-${index}`}
                    className="text-[11px] font-semibold uppercase tracking-wider text-white/75"
                  >
                    Notes
                  </label>
                  <textarea
                    id={`note-${key}-${index}`}
                    value={noteValue}
                    onChange={(e) =>
                      handleNoteChange(bill.name, e.target.value)
                    }
                    placeholder="Add payment confirmation, autopay info, or reminders..."
                    autoFocus
                    className={`min-h-[72px] w-full resize-y rounded-xl border border-white/20 bg-black/45 px-3 py-2 text-sm text-white placeholder-white/40 focus:outline-none ${style.focusRing}`}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          className={`rounded-2xl border px-3 py-3 text-left shadow ${CATEGORY_STYLES.rent.summary}`}
        >
          <div className="mb-1 text-xs text-center font-medium">Rent</div>
          <div className="text-xl font-bold text-center text-white">
            {formatMoney(totals.rent)}
          </div>
        </div>

        <div
          className={`rounded-2xl border px-3 py-3 text-center shadow ${CATEGORY_STYLES.kia_geico.summary}`}
        >
          <label
            htmlFor="kia-geico-amount"
            className="mb-1 block text-xs font-medium"
          >
            Kia / Geico
          </label>
          <div className="mx-auto flex max-w-[110px] items-center justify-center rounded-lg border border-amber-300/35 bg-black/40 px-2 py-0.5">
            <span className="mr-0.5 text-base font-bold text-white">$</span>
            <input
              id="kia-geico-amount"
              type="number"
              min="0"
              step="any"
              value={kiaGeicoInput}
              onChange={(e) => setKiaGeicoInput(e.target.value)}
              aria-label="Kia / Geico amount"
              className="w-full bg-transparent text-center text-lg font-bold text-white focus:outline-none"
            />
          </div>
        </div>

        <div
          className={`rounded-2xl border px-3 py-3 text-center shadow ${CATEGORY_STYLES.subs.summary}`}
        >
          <div className="mb-1 text-xs font-medium">Subs & Bills</div>
          <div className="text-xl font-bold text-white">
            {formatMoney(totals.subs)}
          </div>
        </div>

        <div className="rounded-2xl border border-pink-400/50 bg-gradient-to-br from-pink-500/30 via-indigo-500/20 to-slate-900/90 px-3 py-3 text-center text-pink-200 shadow">
          <div className="mb-1 text-xs font-medium">Total Bills</div>
          <div className="text-xl font-bold text-white">
            {formatMoney(totals.total)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Expenses;
