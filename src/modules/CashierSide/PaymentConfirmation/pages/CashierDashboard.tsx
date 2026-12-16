import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  CalendarDays,
  CircleDollarSign,
  Clock3,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://backend-iconic-resto.onrender.com/api"
).replace(/\/+$/, "");

interface PaymentTotal {
  count: number;
  amount: number;
}

interface DailySummary {
  date: string;
  total_orders: number;
  paid: PaymentTotal;
  unpaid: PaymentTotal;
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

const getDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export default function CashierDashboard() {
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [selectedDate, setSelectedDate] = useState(() =>
    getDateKey(new Date()),
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const fetchInFlight = useRef(false);
  const hasSummary = useRef(false);
  const selectedDateRef = useRef(selectedDate);
  const pendingDateRef = useRef<string | null>(null);
  const fetchSummaryRef = useRef<((date?: string) => Promise<void>) | null>(
    null,
  );

  const fetchSummary = useCallback(async (requestedDate?: string) => {
    const date = requestedDate ?? selectedDateRef.current;

    if (fetchInFlight.current) {
      pendingDateRef.current = date;
      return;
    }

    fetchInFlight.current = true;
    pendingDateRef.current = null;
    const requestDate = date;
    if (hasSummary.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await axios.get(`${API_URL}/cashier/dashboard-summary`, {
        params: { date },
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      const data = response.data?.data as DailySummary | undefined;
      if (
        !data ||
        typeof data.date !== "string" ||
        typeof data.paid?.amount !== "number" ||
        typeof data.unpaid?.amount !== "number"
      ) {
        throw new Error("The daily payment summary was not returned.");
      }

      if (requestDate === selectedDateRef.current) {
        setSummary(data);
        hasSummary.current = true;
        setLastUpdated(new Date());
        setError(null);
      }
    } catch (requestError) {
      console.error("Failed to load cashier dashboard:", requestError);
      const message = axios.isAxiosError(requestError)
        ? requestError.response?.data?.message
        : requestError instanceof Error
          ? requestError.message
          : null;
      if (requestDate === selectedDateRef.current) {
        setError(
          typeof message === "string"
            ? message
            : "Could not load the payment summary. Please try again.",
        );
      }
    } finally {
      fetchInFlight.current = false;
      setLoading(false);
      setRefreshing(false);
      const pendingDate = pendingDateRef.current;
      if (pendingDate && pendingDate !== requestDate) {
        void fetchSummaryRef.current?.(pendingDate);
      }
    }
  }, []);
  const handleDateChange = (date: string) => {
    if (!date) return;

    selectedDateRef.current = date;
    setSelectedDate(date);
    void fetchSummary(date);
  };

  useEffect(() => {
    fetchSummaryRef.current = fetchSummary;
  }, [fetchSummary]);

  useEffect(() => {
    const initialFetchId = window.setTimeout(() => {
      void fetchSummaryRef.current?.();
    }, 0);

    const refreshVisiblePage = () => {
      if (document.visibilityState === "visible") {
        void fetchSummaryRef.current?.();
      }
    };

    const intervalId = window.setInterval(refreshVisiblePage, 15000);
    document.addEventListener("visibilitychange", refreshVisiblePage);
    window.addEventListener("focus", refreshVisiblePage);

    return () => {
      window.clearTimeout(initialFetchId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshVisiblePage);
      window.removeEventListener("focus", refreshVisiblePage);
    };
  }, []);

  const cards = summary
    ? [
        {
          title: "Verified payments",
          amount: summary.paid.amount,
          count: summary.paid.count,
          description: "Payments confirmed on this date",
          icon: CircleDollarSign,
          color: "text-emerald-700",
          iconSurface: "bg-emerald-50",
          border: "border-emerald-100",
        },
        {
          title: "Awaiting payment",
          amount: summary.unpaid.amount,
          count: summary.unpaid.count,
          description: "Orders not yet paid on this date",
          icon: Clock3,
          color: "text-amber-700",
          iconSurface: "bg-amber-50",
          border: "border-amber-100",
        },
      ]
    : [];

  if (loading && !summary) {
    return (
      <div className="mx-auto max-w-6xl animate-pulse space-y-6">
        <div className="h-48 rounded-3xl bg-stone-800" />
        <div className="grid gap-5 md:grid-cols-2">
          <div className="h-44 rounded-3xl bg-white" />
          <div className="h-44 rounded-3xl bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#28231f] px-6 py-7 text-white shadow-sm sm:px-9 sm:py-9">
        <div className="absolute -right-12 -top-24 -z-10 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute -bottom-28 right-1/4 -z-10 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium tracking-wide text-orange-200">
              <ShoppingBag size={14} />
              CASHIER OVERVIEW
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Payments by date
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-stone-300 sm:text-base">
              Track confirmed payments and orders still awaiting payment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-stone-200">
              <CalendarDays size={17} className="text-orange-300" />
              <label className="flex items-center gap-2">
                <span className="text-stone-300">Filter date</span>
                <input
                  type="date"
                  value={selectedDate}
                  max={getDateKey(new Date())}
                  onChange={(event) => handleDateChange(event.target.value)}
                  className="rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-sm text-white outline-none [color-scheme:dark] focus:border-orange-300 disabled:opacity-70"
                  aria-label="Filter cashier totals by date"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void fetchSummary()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/15 disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800 sm:flex-row sm:items-center"
        >
          <span>
            {error}
            {lastUpdated && " Showing the last successfully loaded totals."}
          </span>
          {!summary && (
            <button
              type="button"
              onClick={() => void fetchSummary()}
              className="w-fit font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          )}
        </div>
      )}

      <section className="grid gap-5 md:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              key={card.title}
              className={`rounded-3xl border ${card.border} bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-8`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-stone-500">
                    {card.title}
                  </p>
                  <p
                    className={`mt-3 text-3xl font-semibold tracking-tight ${card.color} sm:text-4xl`}
                  >
                    {currency.format(Number(card.amount) || 0)}
                  </p>
                </div>
                <span
                  className={`rounded-2xl ${card.iconSurface} p-3 ${card.color}`}
                >
                  <Icon size={24} strokeWidth={1.8} />
                </span>
              </div>
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-stone-100 pt-4 text-sm text-stone-500">
                <span>{card.description}</span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${card.iconSurface} ${card.color}`}
                >
                  {card.count} {card.count === 1 ? "order" : "orders"}
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {summary && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-orange-100 bg-white px-5 py-4 text-sm text-stone-600 sm:flex-row sm:items-center">
          <span>
            {summary.total_orders} total orders recorded on this date. Unpaid
            totals include orders that may already have been served.
          </span>
          <span className="text-xs text-stone-400">
            Updates automatically every 15 seconds
          </span>
        </div>
      )}
    </div>
  );
}
