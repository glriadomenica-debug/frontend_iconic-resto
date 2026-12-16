import { useEffect, useState } from "react";
import { AiFillCloseCircle } from "react-icons/ai";
import type { ApiFieldErrors } from "../../../helpers/apiErrors";

interface Category {
  id: number;
  category_name: string;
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

interface ProductModalProps {
  title: string;
  openModal: boolean;
  setOpenModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleSubmit: () => void;
  handleChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => void;
  handleImageChange: (file: File | null) => void;
  handleSizeToggle: (size: SizeName) => void;
  formProduct: FormProduct;
  categories: Category[];
  saving: boolean;
  fieldErrors: ApiFieldErrors;
  errorMessage: string | null;
}

export default function ProductModal({
  title,
  openModal,
  setOpenModal,
  handleSubmit,
  handleChange,
  handleImageChange,
  handleSizeToggle,
  formProduct,
  categories,
  saving,
  fieldErrors,
  errorMessage,
}: ProductModalProps) {
  const [previewImage, setPreviewImage] = useState("");
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    if (!formProduct.image) {
      setPreviewImage("");
      return;
    }

    const url = URL.createObjectURL(formProduct.image);
    setPreviewImage(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [formProduct.image]);

  if (!openModal) return null;

  const enabledSizes = Object.entries(formProduct.sizes).filter(
    ([, data]) => data.enabled,
  );
  const fieldErrorClass = (field: string) =>
    fieldErrors[field]?.length
      ? "border-red-400 focus:border-red-500 focus:ring-red-100"
      : "border-gray-300 focus:border-orange-500 focus:ring-orange-100";
  const formatFieldLabel = (field: string) => {
    if (field === "category_id") return "Category";
    if (field === "product_name") return "Product Name";
    if (field === "image") return "Product Image";
    if (field === "sizes") return "Sizes";

    const sizeError = field.match(/^sizes\.(\d+)\.(size|price|stock)$/);
    if (sizeError) {
      const size = enabledSizes[Number(sizeError[1])]?.[0];
      const sizeLabel = size ?? `Size ${Number(sizeError[1]) + 1}`;
      const fieldLabel =
        sizeError[2].charAt(0).toUpperCase() + sizeError[2].slice(1);
      return `${sizeLabel} ${fieldLabel}`;
    }

    return field.replace(/_/g, " ");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setImageError("Choose a valid image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError("Choose an image smaller than 5 MB.");
      return;
    }

    setImageError(null);
    handleImageChange(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
      onClick={() => setOpenModal(false)}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-xl font-semibold text-gray-800">{title}</h2>

          <button
            type="button"
            onClick={() => setOpenModal(false)}
            disabled={saving}
            className="text-gray-500 hover:text-red-500 disabled:opacity-50 cursor-pointer"
          >
            <AiFillCloseCircle size={25} />
          </button>
        </div>

        {(errorMessage ||
          Object.keys(fieldErrors).length > 0 ||
          imageError) && (
          <div
            role="alert"
            aria-live="polite"
            className="mx-6 mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <p className="font-semibold">
              {errorMessage || "Please review the highlighted information."}
            </p>
            {Object.keys(fieldErrors).length > 0 && (
              <ul className="mt-2 list-inside list-disc space-y-1">
                {Object.entries(fieldErrors).map(([field, messages]) => (
                  <li key={field}>
                    <span className="font-medium">
                      {formatFieldLabel(field)}:
                    </span>{" "}
                    {messages.join(" ")}
                  </li>
                ))}
              </ul>
            )}
            {imageError && <p className="mt-2">{imageError}</p>}
          </div>
        )}

        {/* Form */}
        <div className="space-y-5 px-6 py-6">
          {/* Category */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Category
            </label>

            <select
              name="category_id"
              value={formProduct.category_id}
              onChange={handleChange}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.category_id?.length)}
              className={`w-full rounded-xl border px-4 py-2.5 outline-none ${fieldErrorClass("category_id")}`}
            >
              <option value={0}>Select Category</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.category_name}
                </option>
              ))}
            </select>
          </div>

          {/* Product Name */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Product Name
            </label>

            <input
              type="text"
              name="product_name"
              value={formProduct.product_name}
              onChange={handleChange}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.product_name?.length)}
              placeholder="Enter product name"
              className={`w-full rounded-xl border px-4 py-2.5 outline-none ${fieldErrorClass("product_name")}`}
            />
          </div>

          {/* Image */}
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Product Image
            </label>

            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.image?.length) || Boolean(imageError)}
              className={`w-full rounded-xl border px-4 py-2.5 text-sm ${fieldErrorClass("image")}`}
            />

            {previewImage && (
              <div className="mt-4">
                <img
                  src={previewImage}
                  alt="Preview"
                  className="h-40 w-40 rounded-xl object-cover"
                />
              </div>
            )}
          </div>

          {/* Sizes */}
          <div>
            <label className="mb-3 block text-sm font-medium text-gray-700">
              Sizes, Prices & Stock
            </label>

            <div className="space-y-3">
              {(["Small", "Medium", "Large"] as SizeName[]).map((size) => {
                const sizeIndex = enabledSizes.findIndex(
                  ([enabledSize]) => enabledSize === size,
                );
                const priceErrorKey = `sizes.${sizeIndex}.price`;
                const stockErrorKey = `sizes.${sizeIndex}.stock`;

                return (
                  <div
                    key={size}
                    className="flex items-center gap-3 rounded-xl border border-gray-200 p-3"
                  >
                    <input
                      type="checkbox"
                      checked={formProduct.sizes[size].enabled}
                      onChange={() => handleSizeToggle(size)}
                      disabled={saving}
                      className="h-4 w-4"
                    />

                    <span className="w-20 text-sm font-medium">{size}</span>

                    <div className="grid flex-1 grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-gray-500">
                          Price
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          name={`${size.toLowerCase()}_price`}
                          value={formProduct.sizes[size].price}
                          onChange={handleChange}
                          disabled={!formProduct.sizes[size].enabled || saving}
                          aria-invalid={Boolean(
                            fieldErrors[priceErrorKey]?.length,
                          )}
                          className={`w-full rounded-lg border px-3 py-2 outline-none ${fieldErrorClass(priceErrorKey)}`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-gray-500">
                          Stock
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          name={`${size.toLowerCase()}_stock`}
                          value={formProduct.sizes[size].stock}
                          onChange={handleChange}
                          disabled={!formProduct.sizes[size].enabled || saving}
                          aria-invalid={Boolean(
                            fieldErrors[stockErrorKey]?.length,
                          )}
                          className={`w-full rounded-lg border px-3 py-2 outline-none ${fieldErrorClass(stockErrorKey)}`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white px-6 py-4">
          <button
            type="button"
            onClick={() => setOpenModal(false)}
            disabled={saving}
            className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition cursor-pointer hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="flex items-center rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-medium text-white transition cursor-pointer hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {saving ? (
              <>
                <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Saving...
              </>
            ) : (
              "Add Product"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
