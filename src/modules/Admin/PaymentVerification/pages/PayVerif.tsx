import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { CheckCircle2, X } from "lucide-react";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://backend-iconic-resto.onrender.com/api"
).replace(/\/+$/, "");

interface TransactionDetail {
  id: number;
  qty: number;
  note?: string;
  product: {
    product_name: string;
    price: number;
  };
}

interface Transaction {
  id: number;
  queue_number: number | null;
  queue_date: string | null;
  customer_name: string;
  table_number: string;
  total_price: number;
  payment_method: string;
  payment_status: "unpaid" | "paid";
  kitchen_status: "pending" | "cooking" | "ready" | "served";
  created_at: string;
  transaction_details: TransactionDetail[];
}

export default function PaymentVerificationPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterDate, setFilterDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [verifyingIds, setVerifyingIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [successNotice, setSuccessNotice] = useState<{
    customerName: string;
    total: number;
  } | null>(null);
  const fetchInFlight = useRef(false);
  const successTimeout = useRef<number | null>(null);

  // MODAL
  const [openModal, setOpenModal] = useState(false);
  const [selectedMenus, setSelectedMenus] = useState<TransactionDetail[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState("");

  const token = localStorage.getItem("token");

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const formatCurrency = (value: number) => {
    return `$${Number(value).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const fetchTransactions = useCallback(async () => {
    if (fetchInFlight.current) return;

    fetchInFlight.current = true;
    try {
      const res = await axios({
        method: "GET",
        url: `${API_URL}/transactions`,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const filtered = res.data.data.data.filter(
        (item: Transaction) => item.payment_status !== undefined,
      );

      setTransactions(filtered);
    } catch (error) {
      console.error("Failed to refresh payment transactions:", error);
    } finally {
      fetchInFlight.current = false;
    }
  }, [token]);

  useEffect(() => {
    const initialFetchId = window.setTimeout(() => {
      void fetchTransactions();
    }, 0);

    const refreshVisiblePage = () => {
      if (document.visibilityState === "visible") {
        void fetchTransactions();
      }
    };

    const intervalId = window.setInterval(refreshVisiblePage, 5000);
    document.addEventListener("visibilitychange", refreshVisiblePage);
    window.addEventListener("focus", refreshVisiblePage);

    return () => {
      window.clearTimeout(initialFetchId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshVisiblePage);
      window.removeEventListener("focus", refreshVisiblePage);
    };
  }, [fetchTransactions]);

  useEffect(
    () => () => {
      if (successTimeout.current !== null) {
        window.clearTimeout(successTimeout.current);
      }
    },
    [],
  );

  const filteredTransactions = transactions.filter((item) => {
    const transactionDate = new Date(item.created_at).toLocaleDateString(
      "en-CA",
    );

    if (filterDate && transactionDate !== filterDate) {
      return false;
    }

    if (filterStatus === "paid") {
      return item.payment_status === "paid";
    }

    if (filterStatus === "unpaid") {
      return item.payment_status !== "paid";
    }

    return true;
  });

  const verifyPayment = async (id: number, paymentMethod: string) => {
    if (verifyingIds.has(id)) return;
    setVerifyingIds((current) => new Set(current).add(id));

    try {
      await axios({
        method: "POST",
        url: `${API_URL}/payment-verifications/${id}`,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        data: {
          payment_method: paymentMethod,
          verified_by: user.id,
        },
      });

      const transaction = transactions.find((item) => item.id === id);
      setSuccessNotice({
        customerName: transaction?.customer_name || `Order #${id}`,
        total: Number(transaction?.total_price || 0),
      });

      if (successTimeout.current !== null) {
        window.clearTimeout(successTimeout.current);
      }
      successTimeout.current = window.setTimeout(() => {
        setSuccessNotice(null);
        successTimeout.current = null;
      }, 5000);
    } catch (error) {
      console.error("Failed to verify payment:", error);
      const message = axios.isAxiosError(error)
        ? error.response?.data?.message
        : null;
      alert(
        typeof message === "string"
          ? message
          : "Unable to verify payment. The transaction list will be refreshed.",
      );
    } finally {
      setVerifyingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      await fetchTransactions();
    }
  };

  const viewMenus = async (transactionId: number, customer: string) => {
    try {
      const res = await axios({
        method: "GET",
        url: `${API_URL}/transactions/${transactionId}/details`,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      console.log(res.data);

      setSelectedMenus(res.data.data);
      setSelectedCustomer(customer);
      setOpenModal(true);
    } catch (error) {
      console.log(error);
    }
  };

  const getPaymentStatusLabel = (status: Transaction["payment_status"]) => {
    if (status === "paid") {
      return "Paid";
    }

    return "Unpaid";
  };

  const formatPaymentType = (value: string) => {
    return value
      .replace(/_/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const getKitchenStatusLabel = (status: Transaction["kitchen_status"]) => {
    switch (status) {
      case "pending":
        return "Pending";

      case "cooking":
        return "Cooking";

      case "ready":
        return "Served";

      case "served":
        return "Served";

      default:
        return status;
    }
  };

  return (
    <div className="p-6 min-h-screen bg-gray-100">
      {successNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 top-5 z-[60] flex w-[min(24rem,calc(100vw-2.5rem))] items-start gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-xl shadow-emerald-950/10"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-900">Payment verified</p>
            <p className="mt-0.5 truncate text-sm text-gray-600">
              {successNotice.customerName} ·{" "}
              {formatCurrency(successNotice.total)} marked as paid.
            </p>
            <p className="mt-2 text-xs font-medium text-emerald-700">
              Verification completed successfully
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss success message"
            onClick={() => {
              setSuccessNotice(null);
              if (successTimeout.current !== null) {
                window.clearTimeout(successTimeout.current);
                successTimeout.current = null;
              }
            }}
            className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>
      )}

      <div className="mb-6 flex justify-end items-center gap-3">
        <label className="text-sm font-medium text-gray-700">Date</label>

        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="border border-gray-300 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-orange-400"
        />

        <label className="text-sm font-medium text-gray-700">
          Filter Payment
        </label>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="border border-gray-300 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-orange-400"
        >
          <option value="all">All</option>
          <option value="paid">Already Paid</option>
          <option value="unpaid">Not Paid Yet</option>
        </select>
      </div>

      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">
          Payment Verification
        </h1>

        <p className="text-gray-500">
          Verify customer payments · Updates every 5 seconds
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredTransactions.length > 0 ? (
          filteredTransactions.map((t) => (
            <div key={t.id} className="bg-white rounded-2xl shadow-md p-5">
              <div className="mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">
                      {t.customer_name}
                    </h2>

                    <p className="text-gray-500">Table {t.table_number}</p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm text-gray-500">Queue</p>

                    <p className="text-xl font-bold text-orange-500">
                      {t.queue_number
                        ? `#${String(t.queue_number).padStart(3, "0")}`
                        : "-"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-md">
                <div className="flex justify-between">
                  <span>Total</span>

                  <span className="font-semibold text-orange-500">
                    {formatCurrency(t.total_price)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Payment Type</span>

                  <span className="capitalize">
                    {formatPaymentType(t.payment_method)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Payment Status</span>

                  <span
                    className={`font-semibold capitalize ${
                      t.payment_status === "paid"
                        ? "text-green-600"
                        : "text-yellow-600"
                    }`}
                  >
                    {getPaymentStatusLabel(t.payment_status)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Kitchen Status</span>

                  <span
                    className={`font-semibold capitalize ${
                      t.kitchen_status === "ready"
                        ? "text-blue-600"
                        : t.kitchen_status === "cooking"
                          ? "text-orange-600"
                          : t.kitchen_status === "served"
                            ? "text-green-600"
                            : "text-yellow-600"
                    }`}
                  >
                    {getKitchenStatusLabel(t.kitchen_status)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Date</span>

                  <span>
                    {new Date(t.created_at).toLocaleDateString("id-ID")}
                  </span>
                </div>
              </div>

              <button
                onClick={() => viewMenus(t.id, t.customer_name)}
                className="w-full mt-5 bg-blue-500 hover:bg-blue-600 text-white py-3 rounded-xl transition cursor-pointer"
              >
                View Ordered Menu
              </button>

              {t.payment_status !== "paid" ? (
                <button
                  type="button"
                  onClick={() => verifyPayment(t.id, t.payment_method)}
                  disabled={verifyingIds.has(t.id)}
                  className="w-full mt-3 bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white py-3 rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {verifyingIds.has(t.id) ? "Verifying..." : "Verify Payment"}
                </button>
              ) : (
                <button
                  disabled
                  className="w-full mt-3 bg-gray-400 text-white py-3 rounded-xl cursor-not-allowed"
                >
                  Already Paid
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="col-span-full bg-white rounded-2xl shadow-md p-10 text-center text-gray-500">
            No transaction found
          </div>
        )}
      </div>

      {openModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-[90%] max-w-lg">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-2xl font-bold">
                Ordered Menu - {selectedCustomer}
              </h2>

              <button
                onClick={() => setOpenModal(false)}
                className="text-red-500 font-bold text-xl"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 max-h-[400px] overflow-y-auto">
              {selectedMenus.map((item) => (
                <div
                  key={item.id}
                  className="border rounded-xl p-4 flex justify-between items-center"
                >
                  <div>
                    <h3 className="font-semibold">
                      {item.product.product_name}
                    </h3>

                    <p className="text-sm text-gray-500">Qty : {item.qty}</p>

                    {item.note && (
                      <p className="text-sm text-orange-500">
                        Note : {item.note}
                      </p>
                    )}
                  </div>

                  <div className="font-semibold text-orange-500">
                    {formatCurrency(item.product.price * item.qty)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
