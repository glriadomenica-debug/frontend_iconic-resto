import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

interface TransactionDetail {
  product?: {
    product_name?: string;
  };
  qty?: number;
}

interface Transaction {
  id: number;
  total_price: number;
  payment_status: string;
  payment_method: string;
  kitchen_status: string;
  created_at: string;
  transaction_details?: TransactionDetail[];
}

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://backend-iconic-resto.onrender.com/api"
).replace(/\/+$/, "");

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

const compactCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const getLocalDateKey = (value: string) => {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getTodayDateKey = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export default function AdminDashboard() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(() =>
    getTodayDateKey().slice(0, 7),
  );
  const [selectedDay, setSelectedDay] = useState(getTodayDateKey);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    const fetchTransactions = () => {
      if (!active || requestInFlight || document.visibilityState === "hidden") {
        return;
      }

      requestInFlight = true;
      axios
        .get(`${API_URL}/transactions/report`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        })
        .then((res) => {
          if (!active) return;

          setTransactions(Array.isArray(res.data?.data) ? res.data.data : []);
        })
        .catch((error) => {
          console.error("Failed to fetch dashboard transactions:", error);
        })
        .finally(() => {
          requestInFlight = false;
          if (active) setLoading(false);
        });
    };

    const initialFetchId = window.setTimeout(fetchTransactions, 0);
    const intervalId = window.setInterval(fetchTransactions, 15000);
    document.addEventListener("visibilitychange", fetchTransactions);
    window.addEventListener("focus", fetchTransactions);

    return () => {
      active = false;
      window.clearTimeout(initialFetchId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", fetchTransactions);
      window.removeEventListener("focus", fetchTransactions);
    };
  }, []);

  const availableMonths = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...transactions.map((transaction) =>
              getLocalDateKey(transaction.created_at).slice(0, 7),
            ),
            getTodayDateKey().slice(0, 7),
          ],
        ),
      ).sort((a, b) => b.localeCompare(a)),
    [transactions],
  );

  const filteredTransactions = useMemo(
    () => {
      if (selectedDay) {
        return transactions.filter(
          (transaction) =>
            getLocalDateKey(transaction.created_at) === selectedDay,
        );
      }

      return selectedMonth === "all"
        ? transactions
        : transactions.filter(
            (transaction) =>
              getLocalDateKey(transaction.created_at).slice(0, 7) ===
              selectedMonth,
          );
    },
    [selectedDay, selectedMonth, transactions],
  );

  const totalRevenue = useMemo(
    () =>
      filteredTransactions
        .filter((transaction) => transaction.payment_status === "paid")
        .reduce(
          (sum, transaction) => sum + Number(transaction.total_price || 0),
          0,
        ),
    [filteredTransactions],
  );

  const kitchenCounts = useMemo(
    () => ({
      pending: filteredTransactions.filter(
        (transaction) => transaction.kitchen_status === "pending",
      ).length,
      cooking: filteredTransactions.filter(
        (transaction) => transaction.kitchen_status === "cooking",
      ).length,
      ready: filteredTransactions.filter(
        (transaction) => transaction.kitchen_status === "ready",
      ).length,
      served: filteredTransactions.filter(
        (transaction) => transaction.kitchen_status === "served",
      ).length,
    }),
    [filteredTransactions],
  );

  const paymentBreakdown = useMemo(
    () =>
      [
        { value: "cashier_payment", label: "Cashier payment" },
        { value: "self_payment", label: "Self payment" },
      ].map((method) => {
        const methodTransactions = filteredTransactions.filter(
          (transaction) => transaction.payment_method === method.value,
        );

        return {
          ...method,
          paid: methodTransactions.filter(
            (transaction) => transaction.payment_status === "paid",
          ).length,
          unpaid: methodTransactions.filter(
            (transaction) => transaction.payment_status !== "paid",
          ).length,
          servedUnpaid: methodTransactions.filter(
            (transaction) =>
              transaction.payment_status !== "paid" &&
              transaction.kitchen_status === "served",
          ).length,
        };
      }),
    [filteredTransactions],
  );

  const topProducts = useMemo(() => {
    const productMap: Record<string, number> = {};
    filteredTransactions
      .filter((transaction) => transaction.payment_status === "paid")
      .forEach((transaction) => {
        transaction.transaction_details?.forEach((detail) => {
          const productName = detail.product?.product_name;
          if (productName) {
            productMap[productName] =
              (productMap[productName] || 0) + Number(detail.qty || 0);
          }
        });
      });

    return Object.entries(productMap)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [filteredTransactions]);

  const revenueData = useMemo(() => {
    const revenueMap: Record<string, number> = {};
    filteredTransactions.forEach((transaction) => {
      if (transaction.payment_status !== "paid") return;

      const date = getLocalDateKey(transaction.created_at);
      revenueMap[date] =
        (revenueMap[date] || 0) + Number(transaction.total_price || 0);
    });

    return Object.entries(revenueMap)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, revenue]) => ({ date, revenue }));
  }, [filteredTransactions]);

  const totalTransactions = filteredTransactions.filter(
    (transaction) => transaction.payment_status === "paid",
  ).length;
  const todayDateKey = getTodayDateKey();
  const selectedPeriod = selectedDay
    ? new Date(`${selectedDay}T00:00:00`).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : selectedMonth === "all"
      ? "all recorded transactions"
      : new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        });

  const formatDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl animate-pulse space-y-6">
        <div className="h-36 rounded-3xl bg-orange-100" />
        <div className="grid gap-5 md:grid-cols-2">
          <div className="h-36 rounded-3xl bg-white" />
          <div className="h-36 rounded-3xl bg-white" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="h-32 rounded-3xl bg-white" />
          ))}
        </div>
        <div className="h-60 rounded-3xl bg-white" />
        <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <div className="h-[390px] rounded-3xl bg-white" />
          <div className="h-[390px] rounded-3xl bg-white" />
        </div>
      </div>
    );
  }

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const mostOrdered = Math.max(...topProducts.map((item) => item.total), 1);
  const kitchenMetrics = [
    {
      label: "Pending acceptance",
      value: kitchenCounts.pending,
      note: "Waiting for kitchen",
      color: "bg-amber-500",
      surface: "bg-amber-50 text-amber-700",
    },
    {
      label: "Accepted · cooking",
      value: kitchenCounts.cooking,
      note: "Being prepared",
      color: "bg-blue-500",
      surface: "bg-blue-50 text-blue-700",
    },
    {
      label: "Ready to serve",
      value: kitchenCounts.ready,
      note: "Waiting to be served",
      color: "bg-violet-500",
      surface: "bg-violet-50 text-violet-700",
    },
    {
      label: "Already served",
      value: kitchenCounts.served,
      note: "Food delivered",
      color: "bg-emerald-500",
      surface: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#28231f] px-6 py-7 text-white shadow-sm sm:px-9 sm:py-9">
        <div className="absolute -right-12 -top-24 -z-10 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute -bottom-28 right-1/4 -z-10 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium tracking-wide text-orange-200">
              <Sparkles size={14} />
              YOUR RESTAURANT, AT A GLANCE
            </div>
            <h1 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Restaurant sales, at a glance.
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-stone-300 sm:text-base">
              Review revenue, orders and popular dishes in one place.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-end">
            <label className="flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                Reporting period
              </span>
              <select
                value={selectedMonth}
                onChange={(event) => {
                  setSelectedMonth(event.target.value);
                  setSelectedDay("");
                }}
                className="min-w-40 rounded-xl border border-white/10 bg-[#38312b] px-3 py-2.5 text-sm text-white outline-none transition focus:border-orange-400"
              >
                <option value="all">All time</option>
                {availableMonths.map((month) => (
                  <option key={month} value={month}>
                    {new Date(`${month}-01T00:00:00`).toLocaleDateString(
                      "en-US",
                      { month: "long", year: "numeric" },
                    )}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                Specific day
              </span>
              <input
                type="date"
                value={selectedDay}
                max={todayDateKey}
                onChange={(event) => {
                  setSelectedDay(event.target.value);
                  setSelectedMonth(
                    event.target.value
                      ? event.target.value.slice(0, 7)
                      : "all",
                  );
                }}
                className="min-w-40 rounded-xl border border-white/10 bg-[#38312b] px-3 py-2.5 text-sm text-white outline-none transition focus:border-orange-400"
              />
            </label>

            <div className="inline-flex w-fit items-center gap-2.5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-stone-200">
              <CalendarDays size={17} className="text-orange-300" />
              <span>{today}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <article className="group rounded-3xl border border-orange-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-7">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-stone-500">
                Total revenue
              </p>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
                {currency.format(totalRevenue)}
              </p>
            </div>
            <span className="rounded-2xl bg-orange-50 p-3 text-orange-600">
              <CircleDollarSign size={23} strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-6 flex items-center gap-2 border-t border-stone-100 pt-4 text-xs text-stone-500">
            <span className="rounded-full bg-emerald-50 p-1 text-emerald-600">
              <ArrowUpRight size={14} />
            </span>
            Revenue from {selectedPeriod}
          </div>
        </article>

        <article className="group rounded-3xl border border-orange-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-7">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-stone-500">
                Paid transactions
              </p>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
                {totalTransactions.toLocaleString("en-US")}
              </p>
            </div>
            <span className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <ShoppingBag size={23} strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-6 flex items-center gap-2 border-t border-stone-100 pt-4 text-xs text-stone-500">
            <span className="rounded-full bg-orange-50 p-1 text-orange-600">
              <ShoppingBag size={14} />
            </span>
            Verified payments in {selectedPeriod}
          </div>
        </article>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-600">
            Order tracking
          </p>
          <h2 className="mt-1 text-xl font-semibold text-stone-900">
            Kitchen progress
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Current status of orders placed{" "}
            {selectedMonth === "all" && !selectedDay
              ? "in all periods"
              : `in ${selectedPeriod}`}
            . Updates every 15 seconds.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kitchenMetrics.map((metric) => (
            <article
              key={metric.label}
              className="rounded-3xl border border-orange-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-stone-600">
                    {metric.label}
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-stone-900">
                    {metric.value.toLocaleString("en-US")}
                  </p>
                </div>
                <span
                  className={`mt-1 h-3 w-3 rounded-full ${metric.color}`}
                  aria-hidden="true"
                />
              </div>
              <p
                className={`mt-4 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${metric.surface}`}
              >
                {metric.note}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-orange-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-600">
              Payment follow-up
            </p>
            <h2 className="mt-1 text-xl font-semibold text-stone-900">
              Paid and unpaid orders
            </h2>
            {/* <p className="mt-1 text-sm text-stone-500">
              Payment status by method, including served orders still awaiting
              payment.
            </p> */}
          </div>
          <span className="rounded-full bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-500">
            {selectedMonth === "all" && !selectedDay
              ? "All periods"
              : selectedPeriod}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {paymentBreakdown.map((method) => (
            <article
              key={method.value}
              className="rounded-2xl border border-stone-100 bg-stone-50/70 p-5"
            >
              <h3 className="font-semibold text-stone-800">{method.label}</h3>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div>
                  <p className="text-xs text-stone-500">Paid</p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-700">
                    {method.paid}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">Unpaid</p>
                  <p className="mt-1 text-2xl font-semibold text-amber-700">
                    {method.unpaid}
                  </p>
                </div>
                <div>
                  <p className="text-xs leading-4 text-stone-500">
                    Served, unpaid
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-orange-700">
                    {method.servedUnpaid}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <article className="min-w-0 rounded-3xl border border-orange-100 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-600">
                GRAPHICS
              </p>
              <h2 className="mt-1 text-xl font-semibold text-stone-900">
                {selectedDay ? "Paid revenue for this day" : "Revenue over time"}
              </h2>
              {selectedDay && (
                <p className="mt-1 text-sm font-medium text-stone-600">
                  {currency.format(totalRevenue)} paid
                </p>
              )}
            </div>
            <span className="rounded-full bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-500">
              {selectedMonth === "all" && !selectedDay
                ? "Daily totals"
                : selectedPeriod}
            </span>
          </div>

          {revenueData.length > 0 ? (
            <ResponsiveContainer width="100%" height={290}>
              <AreaChart
                data={revenueData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f97316" stopOpacity={0.24} />
                    <stop
                      offset="100%"
                      stopColor="#f97316"
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#f1eee9"
                  strokeDasharray="4 5"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDate}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#a8a29e", fontSize: 11 }}
                  dy={10}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(value: number) =>
                    compactCurrency.format(value)
                  }
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#a8a29e", fontSize: 11 }}
                  width={62}
                />
                <Tooltip
                  labelFormatter={(label) => formatDate(String(label))}
                  formatter={(value) => [
                    currency.format(Number(value)),
                    "Revenue",
                  ]}
                  contentStyle={{
                    border: "1px solid #f1eee9",
                    borderRadius: "14px",
                    boxShadow: "0 8px 24px rgba(41, 37, 36, 0.08)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#ea580c"
                  strokeWidth={3}
                  fill="url(#revenueFill)"
                  dot={
                    revenueData.length === 1
                      ? {
                          r: 5,
                          fill: "#ea580c",
                          stroke: "#fff",
                          strokeWidth: 2,
                        }
                      : false
                  }
                  activeDot={{
                    r: 5,
                    fill: "#ea580c",
                    stroke: "#fff",
                    strokeWidth: 3,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[290px] flex-col items-center justify-center rounded-2xl bg-orange-50/60 text-center">
              <span className="mb-3 rounded-2xl bg-white p-3 text-orange-500 shadow-sm">
                <CircleDollarSign size={23} />
              </span>
              <p className="font-medium text-stone-700">
                No revenue to chart yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                Transaction activity will appear here.
              </p>
            </div>
          )}
        </article>

        <article className="rounded-3xl border border-orange-100 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-600">
              Customer favorites
            </p>
            <h2 className="mt-1 text-xl font-semibold text-stone-900">
              Most ordered
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Top dishes from most ordered to least ordered
            </p>
          </div>

          {topProducts.length > 0 ? (
            <ol className="space-y-5">
              {topProducts.map((product, index) => (
                <li key={product.name}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-semibold ${
                          index === 0
                            ? "bg-orange-500 text-white"
                            : "bg-orange-50 text-orange-700"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="truncate text-sm font-medium text-stone-800">
                        {product.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-stone-700">
                      {product.total.toLocaleString("en-US")}
                    </span>
                  </div>
                  <div className="ml-11 h-2 overflow-hidden rounded-full bg-orange-50">
                    <div
                      className={`h-full rounded-full ${
                        index === 0 ? "bg-orange-500" : "bg-orange-300"
                      }`}
                      style={{
                        width: `${Math.max((product.total / mostOrdered) * 100, 4)}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="flex h-[290px] flex-col items-center justify-center rounded-2xl bg-orange-50/60 text-center">
              <span className="mb-3 rounded-2xl bg-white p-3 text-orange-500 shadow-sm">
                <ShoppingBag size={23} />
              </span>
              <p className="font-medium text-stone-700">
                No dishes to rank yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                Your bestsellers will show up here.
              </p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
