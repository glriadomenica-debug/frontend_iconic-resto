import { useEffect, useState } from "react";
import axios from "axios";
import { FaCartPlus } from "react-icons/fa";
import { Search, X } from "lucide-react";
import MenuDetailModal from "../../../../components/modals/CustomerSide/Menu/MenuDetailModal";

const API_URL = "http://localhost:8000"; // Replace with your API URL
const ADMIN_WHATSAPP_PHONE = "628211695844";

interface Category {
  id: number;
  category_name: string;
}

interface ProductSize {
  id: number;
  size: "Small" | "Medium" | "Large" | string;
  price: number;
  stock: number;
}

interface Product {
  id: number;
  product_name: string;
  price: number;
  stock: number;
  image: string;
  category?: Category;
  sizes: ProductSize[];
}

interface CartItem extends Product {
  qty: number;
  selectedSize: ProductSize;
}

export default function MenuPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cashier_payment");
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("dine_in");
  const [customerName, setCustomerName] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [selectedTransaction, setSelectedTransaction] = useState<any>(null);
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [openDetail, setOpenDetail] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [openSizeModal, setOpenSizeModal] = useState(false);

  const getCustomerToken = () => {
    let token = localStorage.getItem("customer_token");

    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem("customer_token", token);
    }
    return token;
  };

  const fetchProducts = async (
    page = 1,
    categoryId: number | null = selectedCategory,
    search = searchTerm,
  ) => {
    try {
      const params = new URLSearchParams({ page: String(page) });

      if (categoryId !== null) {
        params.set("category_id", String(categoryId));
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const res = await axios.get(
        `${API_URL}/api/products?${params.toString()}`,
      );

      const productData = res.data?.data?.data || [];

      const productsWithSize = productData.filter(
        (product: Product) =>
          Array.isArray(product.sizes) && product.sizes.length > 0,
      );

      setProducts(productsWithSize);

      setTotalPages(res.data?.data?.last_page || 1);
    } catch (error) {
      console.log("Error fetching products:", error);

      setProducts([]);
      setTotalPages(1);
    }
  };

  const fetchCategories = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_URL}/api/categories`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      console.log("CATEGORY RESPONSE:", res.data);

      const categoryData = res.data?.data?.data || res.data?.data || [];

      setCategories(categoryData);
    } catch (error) {
      console.log("Error fetching categories:", error);

      setCategories([]);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchProducts(currentPage, selectedCategory, searchTerm);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [currentPage, selectedCategory, searchTerm]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleCategoryChange = (categoryId: number | null) => {
    setSelectedCategory(categoryId);
    setCurrentPage(1);
  };

  //open size selection
  const openSizeSelection = (product: Product) => {
    const availableSizes = product.sizes.filter(
      (size) => Number(size.stock || 0) > 0,
    );

    if (availableSizes.length === 0) {
      return;
    }

    setSelectedProduct({ ...product, sizes: availableSizes });
    setSelectedSize(availableSizes[0]);
    setOpenSizeModal(true);
  };

  //  close size modal
  const closeSizeModal = () => {
    setOpenSizeModal(false);
    setSelectedProduct(null);
    setSelectedSize(null);
  };

  //add product to cart
  const addToCart = (product: Product, size: ProductSize) => {
    setCart((prev) => {
      //  Same product + same size = same cart item
      //  Same product + different size = different cart item
      const exist = prev.find(
        (item) => item.id === product.id && item.selectedSize.id === size.id,
      );

      if (exist) {
        if (exist.qty >= size.stock) {
          alert("Stock limit reached!");
          return prev;
        }

        return prev.map((item) =>
          item.id === product.id && item.selectedSize.id === size.id
            ? {
                ...item,
                qty: item.qty + 1,
              }
            : item,
        );
      }

      return [
        ...prev,
        {
          ...product,
          // cart price = selected size price
          price: Number(size.price),
          selectedSize: size,
          qty: 1,
        },
      ];
    });
    closeSizeModal();
  };

  // Change cart quantity
  const changeQty = (productId: number, sizeId: number, qty: number) => {
    const product = products.find((p) => p.id === productId);
    const size = product?.sizes.find((item) => item.id === sizeId);

    if (!product || !size) return;

    if (qty <= 0) {
      setCart((prev) =>
        prev.filter(
          (item) => !(item.id === productId && item.selectedSize.id === sizeId),
        ),
      );
      return;
    }

    if (qty > size.stock) {
      alert("Stock not enough!");
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        item.id === productId && item.selectedSize.id === sizeId
          ? {
              ...item,
              qty,
            }
          : item,
      ),
    );
  };

  //  Calculate total
  const total = cart.reduce(
    (sum, item) => sum + Number(item.selectedSize.price) * item.qty,
    0,
  );

  // Checkout
  const checkout = async () => {
    if (cart.length === 0) {
      setCheckoutError(
        "Your cart is empty. Please add at least one item before checkout.",
      );
      return;
    }

    setCheckoutError("");
    setWhatsappUrl("");

    if (!customerName.trim()) {
      setCheckoutError("Please enter the customer name.");
      return;
    }

    if (orderType === "dine_in" && !tableNumber.trim()) {
      setCheckoutError("Please enter a table number for dine-in.");
      return;
    }

    const whatsappWindow =
      paymentMethod === "self_payment"
        ? window.open("about:blank", "_blank")
        : null;

    try {
      const payload = {
        customer_name: customerName.trim(),
        order_type: orderType,
        table_number: orderType === "dine_in" ? tableNumber.trim() : null,
        payment_method: paymentMethod,
        customer_token: getCustomerToken(),

        items: cart.map((item) => ({
          product_id: item.id,

          // Selected size from Admin
          size_id: item.selectedSize.id,

          qty: item.qty,
        })),
      };

      console.log("CHECKOUT PAYLOAD:", payload);

      const res = await axios.post(`${API_URL}/api/transactions`, payload);

      // The POST response already contains the created transaction
      const transaction = res.data.data;
      const transactionDetails =
        Array.isArray(transaction.transaction_details) &&
        transaction.transaction_details.length > 0
          ? transaction.transaction_details
          : cart.map((item, index) => ({
              id: index + 1,
              qty: item.qty,
              price: Number(item.selectedSize.price),
              subtotal: Number(item.selectedSize.price) * item.qty,
              product: { product_name: item.product_name },
            }));
      const completedTransaction = {
        ...transaction,
        transaction_details: transactionDetails,
      };

      if (paymentMethod === "self_payment") {
        const orderItems = cart
          .map(
            (item) =>
              `${item.qty} x ${item.product_name} (${item.selectedSize.size})`,
          )
          .join("\n");
        const message = `Hello Admin, saya ingin melakukan pembayaran self payment.
Nama Customer: ${customerName}
Jenis Pesanan: ${orderType === "dine_in" ? "Dine-in" : "Takeaway"}
${orderType === "dine_in" ? `Nomor Meja: ${tableNumber}\n` : ""}${transaction.queue_number ? `Nomor Antrian: ${transaction.queue_number}\n` : ""}Pesanan:
${orderItems}
Total Pembayaran: $${Number(transaction.total_price ?? total).toLocaleString(
          "en-US",
          {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          },
        )}
Mohon kirim nomor rekening untuk pembayaran. Terima kasih.`;
        const url = `https://wa.me/${ADMIN_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;

        setWhatsappUrl(url);
        if (whatsappWindow) {
          whatsappWindow.location.href = url;
        }
      }

      setCart([]);
      setSelectedTransaction(completedTransaction);
      setOpenDetail(true);

      setCustomerName("");
      setTableNumber("");
      setOrderType("dine_in");
      await fetchProducts(currentPage, selectedCategory);
    } catch (err: any) {
      whatsappWindow?.close();
      console.log("CHECKOUT ERROR:", err);

      const message =
        err?.response?.data?.message ||
        "Some items are no longer available in the requested quantity.";

      setCheckoutError(message);

      await fetchProducts(currentPage, selectedCategory);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-6 p-4 lg:flex-row lg:p-6">
        {/* Menu section */}
        <div className="w-full rounded-2xl bg-white p-4 shadow-md lg:w-2/3 lg:p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-800">
              Restaurant Menu
            </h1>

            <p className="text-sm text-gray-500">
              Choose your favorite food & drinks
            </p>

            <div className="relative mt-4 max-w-xl">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search dishes or categories"
                aria-label="Search dishes or categories"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-10 text-sm text-gray-700 outline-none transition placeholder:text-gray-400 focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-100"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 transition hover:bg-gray-200 hover:text-gray-700"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <nav className="mt-5" aria-label="Menu categories">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Menu categories
              </p>
              <ul className="flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible">
                <li className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={selectedCategory === null}
                    onClick={() => handleCategoryChange(null)}
                    className={`rounded-full px-4 py-2 text-sm cursor-pointer font-medium transition ${
                      selectedCategory === null
                        ? "bg-orange-500 text-white shadow-sm"
                        : "bg-gray-100 text-gray-600 hover:bg-orange-50 hover:text-orange-600"
                    }`}
                  >
                    All
                  </button>
                </li>
                {categories.map((category) => (
                  <li key={category.id} className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={selectedCategory === category.id}
                      onClick={() => handleCategoryChange(category.id)}
                      className={`rounded-full px-4 py-2 text-sm cursor-pointer font-medium transition ${
                        selectedCategory === category.id
                          ? "bg-orange-500 text-white shadow-sm"
                          : "bg-gray-100 text-gray-600 hover:bg-orange-50 hover:text-orange-600"
                      }`}
                    >
                      {category.category_name}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Products */}
          {products.length > 0 ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-3">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="group relative h-64 overflow-hidden rounded-2xl shadow-md"
                >
                  {/* Product Image */}
                  <img
                    src={p.image}
                    alt={p.product_name}
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-110"
                  />

                  {/* Overlay */}
                  <div className="absolute inset-0 bg-black/40" />

                  {/* Product Information */}
                  <div className="relative flex h-full flex-col justify-end p-4 text-white">
                    <h2 className="text-lg font-bold">{p.product_name}</h2>

                    {/* Size prices */}
                    <div className="mt-1 space-y-0.5 text-xs">
                      {p.sizes
                        .filter((size) => Number(size.stock || 0) > 0)
                        .map((size) => (
                          <div
                            key={size.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span>
                              {size.size} ({size.stock} left)
                            </span>

                            <span className="font-medium">
                              $
                              {Number(size.price).toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        ))}
                    </div>

                    {/* Stock */}
                    {!p.sizes.some((size) => Number(size.stock || 0) > 0) && (
                      <p className="mt-1 text-xs font-semibold text-red-300">
                        SOLD OUT
                      </p>
                    )}

                    {/* Add to CART */}
                    <button
                      type="button"
                      onClick={() => openSizeSelection(p)}
                      disabled={
                        !p.sizes.some((size) => Number(size.stock || 0) > 0)
                      }
                      className={`mt-4 flex items-center justify-center rounded-xl py-2 transition ${
                        !p.sizes.some((size) => Number(size.stock || 0) > 0)
                          ? "cursor-not-allowed bg-gray-400"
                          : "cursor-pointer bg-orange-500 hover:bg-orange-600"
                      }`}
                    >
                      <FaCartPlus className="text-lg text-white" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            // Empty product
            <div className="flex min-h-64 items-center justify-center">
              <p className="text-gray-500">
                {searchTerm.trim()
                  ? `No menu items match "${searchTerm.trim()}".`
                  : selectedCategory !== null
                    ? "No products found in this category."
                    : "No products found."}
              </p>
            </div>
          )}

          {/* Pagination */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
              className={`rounded-lg px-4 py-2 text-white transition ${
                currentPage === 1
                  ? "cursor-not-allowed bg-gray-400"
                  : "cursor-pointer bg-orange-500 hover:bg-orange-600"
              }`}
            >
              Prev
            </button>

            <span className="font-medium text-gray-700">
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
              className={`rounded-lg px-4 py-2 text-white transition ${
                currentPage === totalPages
                  ? "cursor-not-allowed bg-gray-400"
                  : "cursor-pointer bg-orange-500 hover:bg-orange-600"
              }`}
            >
              Next
            </button>
          </div>
        </div>

        {/* Cart section */}
        <div className="h-fit w-full rounded-2xl bg-white p-4 shadow-md lg:w-1/3 lg:p-6">
          <h1 className="mb-5 text-2xl font-bold text-gray-800">Cart Order</h1>

          {/* Customer Name */}
          <div className="mb-4">
            <label className="text-sm font-medium text-gray-700">
              Customer Name
            </label>

            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Input customer name"
              className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>

          <div className="mb-4">
            <p className="text-sm font-medium text-gray-700">Order Type</p>
            <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
              {(
                [
                  { value: "dine_in", label: "Dine-in" },
                  { value: "takeaway", label: "Takeaway" },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={orderType === option.value}
                  onClick={() => {
                    setOrderType(option.value);
                    setTableNumber("");
                    setCheckoutError("");
                  }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    orderType === option.value
                      ? "bg-white text-orange-600 shadow-sm cursor-pointer"
                      : "text-gray-500 hover:text-gray-800 cursor-pointer"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {orderType === "dine_in" && (
            <div className="mb-4">
              <label className="text-sm font-medium text-gray-700">
                Table Number
              </label>

              <input
                type="text"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="Input table number"
                className="mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          )}

          {/* Cart items */}
          <div className="space-y-4">
            {cart.length > 0 ? (
              cart.map((item) => (
                <div
                  key={`${item.id}-${item.selectedSize.id}`}
                  className="border-b pb-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-gray-800">
                        {item.product_name}
                      </h2>

                      {/* Selected Size */}
                      <p className="text-sm font-medium text-orange-500">
                        Size: {item.selectedSize.size}
                      </p>

                      {/* Selected Size Price */}
                      <p className="text-sm text-gray-500">
                        $
                        {Number(item.selectedSize.price).toLocaleString(
                          "en-US",
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          },
                        )}
                      </p>
                    </div>

                    {/* Quantity */}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          changeQty(item.id, item.selectedSize.id, item.qty - 1)
                        }
                        className="h-8 w-8 cursor-pointer rounded-lg bg-red-500 text-white hover:bg-red-600"
                      >
                        -
                      </button>

                      <span className="font-semibold">{item.qty}</span>

                      <button
                        type="button"
                        onClick={() =>
                          changeQty(item.id, item.selectedSize.id, item.qty + 1)
                        }
                        className="h-8 w-8 cursor-pointer rounded-lg bg-green-500 text-white hover:bg-green-600"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Subtotal */}
                  <div className="mt-2 text-right text-sm font-semibold text-gray-700">
                    $
                    {(
                      Number(item.selectedSize.price) * item.qty
                    ).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-gray-500">Cart is empty</p>
            )}
          </div>

          {/* Checkout error */}
          {checkoutError && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-orange-700">
              <div className="text-lg">⚠️</div>

              <div>
                <p className="font-semibold">Checkout unavailable</p>

                <p className="mt-1 text-sm">{checkoutError}</p>
              </div>
            </div>
          )}

          {/* payment method */}
          <div className="mt-5">
            <label className="text-sm font-medium text-gray-700">
              Payment Method
            </label>

            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="cursor-pointer mt-2 w-full rounded-xl border border-gray-300 p-3 outline-none focus:ring-2 focus:ring-orange-400"
            >
              <option value="cashier_payment">Cashier Payment</option>

              <option value="self_payment">Self Payment</option>
            </select>
          </div>

          {/* Total */}
          <div className="mt-6 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800">Total</h2>

            <h2 className="text-lg font-bold text-orange-500">
              $
              {total.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </h2>
          </div>

          {/* checkout button */}
          <button
            type="button"
            onClick={checkout}
            disabled={cart.length === 0}
            className={`mt-5 w-full rounded-xl py-3 text-white transition ${
              cart.length === 0
                ? "cursor-not-allowed bg-gray-300"
                : "cursor-pointer bg-orange-500 hover:bg-orange-600"
            }`}
          >
            Checkout
          </button>
        </div>
      </div>

      {/* Size selection model */}
      {openSizeModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            {/* Modal Header */}
            <div className="mb-5">
              <h2 className="text-xl font-bold text-gray-800">Select Size</h2>

              <p className="mt-1 text-sm text-gray-500">
                {selectedProduct.product_name}
              </p>
            </div>

            <div className="space-y-3">
              {selectedProduct.sizes.map((size) => {
                const isSelected = selectedSize?.id === size.id;

                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`flex w-full items-center justify-between rounded-xl border-2 p-4 text-left transition cursor-pointer ${
                      isSelected
                        ? "border-orange-500 bg-orange-50"
                        : "border-gray-200 hover:border-orange-300"
                    }`}
                  >
                    <div>
                      <p
                        className={`font-semibold ${
                          isSelected ? "text-orange-600" : "text-gray-800"
                        }`}
                      >
                        {size.size}
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        $
                        {Number(size.price).toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {size.stock} available
                      </p>
                    </div>

                    {/* Radio Indicator */}
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        isSelected ? "border-orange-500" : "border-gray-300"
                      }`}
                    >
                      {isSelected && (
                        <div className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={closeSizeModal}
                className="w-full rounded-xl border border-gray-300 py-3 font-medium text-gray-700 transition cursor-pointer hover:bg-gray-100"
              >
                {" "}
                Cancel
              </button>

              <button
                type="button"
                disabled={!selectedSize}
                onClick={() => {
                  if (selectedProduct && selectedSize) {
                    addToCart(selectedProduct, selectedSize);
                  }
                }}
                className={`w-full rounded-xl py-3 font-medium text-white transition ${
                  !selectedSize
                    ? "cursor-not-allowed bg-gray-300"
                    : "cursor-pointer bg-orange-500 hover:bg-orange-600"
                }`}
              >
                {" "}
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      <MenuDetailModal
        open={openDetail}
        setOpen={setOpenDetail}
        data={selectedTransaction}
        whatsappUrl={whatsappUrl}
      />
    </>
  );
}
