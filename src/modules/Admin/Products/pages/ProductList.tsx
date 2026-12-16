import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { AiTwotoneEdit, AiFillDelete } from "react-icons/ai";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  parseApiError,
  type ApiFieldErrors,
} from "../../../../helpers/apiErrors";
import Modal from "../../../../components/modals/Product/ProdModal";
import ProductModalConfirmation from "../../../../components/modals/Product/ProdModalConfirmation";

interface Category {
  id: number;
  category_name: string;
}

interface ProductSize {
  id: number;
  size: "Small" | "Medium" | "Large";
  price: number;
  stock: number;
}

interface Product {
  id: number;
  category_id: number;
  category?: Category;
  product_name: string;
  stock: number;
  image: string;
  sizes: ProductSize[];
}

type SizeName = "Small" | "Medium" | "Large";

interface SizeForm {
  enabled: boolean;
  price: number;
  stock: number;
}

interface FormProduct {
  category_id: number;
  product_name: string;
  image: File | null;
  sizes: Record<SizeName, SizeForm>;
}

// const _initialSizes: Record<SizeName, SizeForm> = {
//   Small: { enabled: true, price: 0 },
//   Medium: { enabled: true, price: 0 },
//   Large: { enabled: true, price: 0 },
// };

export default function ListProduct() {
  const [product, setProduct] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [openModalDelete, setOpenModalDelete] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [Categories, setCategories] = useState<Category[]>([]);
  const [formProduct, setFormProduct] = useState<FormProduct>({
    category_id: 0,
    product_name: "",
    image: null,
    sizes: {
      Small: { enabled: true, price: 0, stock: 0 },
      Medium: { enabled: true, price: 0, stock: 0 },
      Large: { enabled: true, price: 0, stock: 0 },
    },
  });
  const [fieldErrors, setFieldErrors] = useState<ApiFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const hasLoadedProducts = useRef(false);

  const navigate = useNavigate();
  const API_URL = "https://backend-iconic-resto.onrender.com";
  const fetchProduct = async () => {
    if (hasLoadedProducts.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams({ page: String(currentPage) });
      if (selectedCategoryId !== null) {
        params.set("category_id", String(selectedCategoryId));
      }
      if (searchTerm.trim()) {
        params.set("search", searchTerm.trim());
      }

      const res = await axios.get(
        `${API_URL}/api/products?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      const responseData = res.data?.data;
      const products = Array.isArray(responseData)
        ? responseData
        : responseData?.data || [];

      setProduct(products);
      setLastPage(responseData?.last_page || 1);
    } catch (error) {
      console.error("Failed to fetch products:", error);
      toast.error("Could not refresh the product list. Please try again.");
    } finally {
      hasLoadedProducts.current = true;
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchCategory = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/categories`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      setCategories(response.data?.data?.data || []);
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchProduct();
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [currentPage, selectedCategoryId, searchTerm]);

  useEffect(() => {
    fetchCategory();
  }, []);

  const handleChangeProduct = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    const sizeInputFields: Record<
      string,
      { size: SizeName; field: "price" | "stock" }
    > = {
      small_price: { size: "Small", field: "price" },
      small_stock: { size: "Small", field: "stock" },
      medium_price: { size: "Medium", field: "price" },
      medium_stock: { size: "Medium", field: "stock" },
      large_price: { size: "Large", field: "price" },
      large_stock: { size: "Large", field: "stock" },
    };
    const sizeInput = sizeInputFields[name];

    if (sizeInput) {
      const sizeIndex = Object.entries(formProduct.sizes)
        .filter(([, data]) => data.enabled)
        .findIndex(([size]) => size === sizeInput.size);
      const errorKey = `sizes.${sizeIndex}.${sizeInput.field}`;
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[errorKey];
        delete next.sizes;
        return next;
      });
      setFormError(null);

      setFormProduct((prev) => ({
        ...prev,
        sizes: {
          ...prev.sizes,
          [sizeInput.size]: {
            ...prev.sizes[sizeInput.size],
            [sizeInput.field]: Number(value),
          },
        },
      }));
      return;
    }

    setFieldErrors((current) => {
      if (!current[name]) return current;

      const next = { ...current };
      delete next[name];
      return next;
    });
    setFormError(null);

    setFormProduct((prev) => ({
      ...prev,
      [name]: name === "category_id" ? Number(value) : value,
    }));
  };

  const handleSizeToggle = (size: SizeName) => {
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([field]) => field !== "sizes" && !field.startsWith("sizes."),
        ),
      ),
    );
    setFormError(null);

    setFormProduct((prev) => ({
      ...prev,
      sizes: {
        ...prev.sizes,
        [size]: {
          ...prev.sizes[size],
          enabled: !prev.sizes[size].enabled,
        },
      },
    }));
  };

  const handleImageChange = (file: File | null) => {
    setFieldErrors((current) => {
      if (!current.image) return current;

      const next = { ...current };
      delete next.image;
      return next;
    });
    setFormError(null);

    setFormProduct((prev) => ({
      ...prev,
      image: file,
    }));
  };

  const handleSubmitProduct = async () => {
    const validationErrors: ApiFieldErrors = {};
    if (!formProduct.category_id) {
      validationErrors.category_id = ["Select a category for this product."];
    }

    if (!formProduct.product_name.trim()) {
      validationErrors.product_name = ["Enter a product name."];
    }

    const selectedSizes = Object.entries(formProduct.sizes).filter(
      ([, data]) => data.enabled,
    );

    if (selectedSizes.length === 0) {
      validationErrors.sizes = ["Select at least one size."];
    }

    selectedSizes.forEach(([size, data], index) => {
      if (!Number.isFinite(data.price) || Number(data.price) <= 0) {
        validationErrors[`sizes.${index}.price`] = [
          `Enter a valid ${size} price greater than zero.`,
        ];
      }

      if (!Number.isInteger(data.stock) || data.stock < 0) {
        validationErrors[`sizes.${index}.stock`] = [
          `Enter a whole-number stock amount of zero or more for ${size}.`,
        ];
      }
    });

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFormError(null);
      return;
    }

    setFieldErrors({});
    setFormError(null);

    try {
      setSaving(true);

      const formData = new FormData();
      formData.append("category_id", String(formProduct.category_id));
      formData.append("product_name", formProduct.product_name.trim());
      selectedSizes.forEach(([size, data], index) => {
        formData.append(`sizes[${index}][size]`, size);
        formData.append(`sizes[${index}][price]`, String(data.price));
        formData.append(`sizes[${index}][stock]`, String(data.stock));
      });

      if (formProduct.image) {
        formData.append("image", formProduct.image);
      }

      await axios.post(`${API_URL}/api/products`, formData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      setFormProduct({
        category_id: 0,
        product_name: "",
        image: null,
        sizes: {
          Small: {
            enabled: true,
            price: 0,
            stock: 0,
          },
          Medium: {
            enabled: true,
            price: 0,
            stock: 0,
          },
          Large: {
            enabled: true,
            price: 0,
            stock: 0,
          },
        },
      });

      setOpenModal(false);
      toast.success("Product saved. Refreshing the list…");
      void fetchProduct();
    } catch (error: unknown) {
      console.error("CREATE PRODUCT ERROR:", error);
      const apiError = parseApiError(error);
      setFieldErrors(apiError.fieldErrors ?? {});
      setFormError(
        apiError.fieldErrors
          ? null
          : apiError.message ?? "Could not save product. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };
  const handleDeleteProd = async () => {
    if (!selectedId) return;

    try {
      await axios.delete(`${API_URL}/api/products/${selectedId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      setSelectedId(null);
      setOpenModalDelete(false);
      setProduct((current) =>
        current.filter((item) => item.id !== selectedId),
      );
      toast.success("Product deleted.");

      if (product.length === 1 && currentPage > 1) {
        setCurrentPage((page) => page - 1);
      } else {
        void fetchProduct();
      }
    } catch (error: unknown) {
      console.error(error);
      const apiError = parseApiError(error);
      toast.error(
        apiError.message ?? "Could not delete product. Please try again.",
      );
    }
  };

  const handleOpenAddModal = () => {
    setFieldErrors({});
    setFormError(null);
    setFormProduct({
      category_id: 0,
      product_name: "",
      image: null,
      sizes: {
        Small: {
          enabled: true,
          price: 0,
          stock: 0,
        },
        Medium: {
          enabled: true,
          price: 0,
          stock: 0,
        },
        Large: {
          enabled: true,
          price: 0,
          stock: 0,
        },
      },
    });
    setOpenModal(true);
  };

  const formatCurrency = (value: number) => {
    return `$${Number(value || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const getImageUrl = (image?: string) => {
    if (!image) return "";

    if (image.startsWith("http://") || image.startsWith("https://")) {
      return image;
    }

    if (image.startsWith("storage/")) {
      return `${API_URL}/${image}`;
    }
    return `${API_URL}/storage/${image}`;
  };

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={5000}
        newestOnTop
        closeOnClick
        pauseOnHover
        theme="light"
      />

      <div className="rounded-2xl bg-white p-6 shadow-md">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="text-2xl font-semibold text-gray-800">Product</h1>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {refreshing && (
              <span
                role="status"
                className="text-sm text-gray-500"
              >
                Updating products…
              </span>
            )}
            <div>
              <label
                htmlFor="product-search"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Search Products
              </label>

              <input
                id="product-search"
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Product or category"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400 sm:w-56"
              />
            </div>

            <div>
              <label
                htmlFor="product-category-filter"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Filter by Category
              </label>

              <select
                id="product-category-filter"
                value={selectedCategoryId ?? ""}
                onChange={(e) => {
                  const value = e.target.value;
                  setSelectedCategoryId(value ? Number(value) : null);
                  setCurrentPage(1);
                }}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400 sm:w-56"
              >
                <option value="">All Categories</option>
                {Categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.category_name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-medium text-white transition cursor-pointer hover:bg-orange-600"
            >
              Add Product
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-md">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Total Stock</th>
                <th className="px-4 py-3">Size Stock</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-500">
                    Loading products...
                  </td>
                </tr>
              ) : product.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-500">
                    No products found.
                  </td>
                </tr>
              ) : (
                product.map((item) => (
                  <tr key={item.id} className="border-b">
                    {/* image */}
                    <td className="px-4 py-3">
                      {item.image ? (
                        <img
                          src={getImageUrl(item.image)}
                          alt={item.product_name}
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gray-100 text-xs text-gray-400">
                          No Image
                        </div>
                      )}
                    </td>

                    {/* Product */}
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {item.product_name}
                    </td>

                    {/* Category */}
                    <td className="px-4 py-3 text-gray-600">
                      {item.category?.category_name || "-"}
                    </td>

                    {/* Stock */}
                    <td className="px-4 py-3 text-gray-600">
                      {item.sizes.reduce(
                        (total, size) => total + Number(size.stock || 0),
                        0,
                      )}
                    </td>

                    {/* size */}
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        {item.sizes?.map((size) => (
                          <div key={size.id}>
                            {size.size}: {size.stock} in stock
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        {item.sizes?.map((size) => (
                          <div key={size.id}>{formatCurrency(size.price)}</div>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`edit/${item.id}`)}
                          className="rounded-lg p-2 text-blue-500 transition cursor-pointer hover:bg-blue-50"
                        >
                          <AiTwotoneEdit size={20} />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.id);
                            setOpenModalDelete(true);
                          }}
                          className="rounded-lg p-2 text-red-500 transition cursor-pointer hover:bg-red-50"
                        >
                          <AiFillDelete size={20} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((prev) => prev - 1)}
            className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>

          <span className="px-3 text-sm text-gray-600">
            Page {currentPage} of {lastPage}
          </span>

          <button
            type="button"
            disabled={currentPage === lastPage}
            onClick={() => setCurrentPage((prev) => prev + 1)}
            className="rounded-lg border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* modal add product/menu */}
      <Modal
        openModal={openModal}
        setOpenModal={setOpenModal}
        handleChange={handleChangeProduct}
        handleSubmit={handleSubmitProduct}
        handleImageChange={handleImageChange}
        handleSizeToggle={handleSizeToggle}
        formProduct={formProduct}
        categories={Categories}
        title="Add New Product"
        saving={saving}
        fieldErrors={fieldErrors}
        errorMessage={formError}
      />

      {/* modal delete*/}
      <ProductModalConfirmation
        openModal={openModalDelete}
        setOpenModal={setOpenModalDelete}
        title="Delete Product"
        description="Are you sure you want to delete this product?"
        handleSubmit={handleDeleteProd}
      />
    </>
  );
}
