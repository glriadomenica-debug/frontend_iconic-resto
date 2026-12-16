import axios from "axios";

export type ApiFieldErrors = Record<string, string[]>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const normalizeFieldErrors = (value: unknown): ApiFieldErrors | null => {
  if (!isRecord(value)) return null;

  const errors: ApiFieldErrors = {};
  Object.entries(value).forEach(([field, messages]) => {
    const fieldMessages = Array.isArray(messages)
      ? messages.filter((message): message is string => typeof message === "string")
      : typeof messages === "string"
        ? [messages]
        : [];

    if (fieldMessages.length > 0) {
      errors[field] = fieldMessages;
    }
  });

  return Object.keys(errors).length > 0 ? errors : null;
};

export const parseApiError = (error: unknown) => {
  const responseData = axios.isAxiosError(error) ? error.response?.data : null;
  const payload = isRecord(responseData) ? responseData : null;

  return {
    fieldErrors:
      normalizeFieldErrors(payload?.message) ??
      normalizeFieldErrors(payload?.errors) ??
      normalizeFieldErrors(payload?.data),
    message: typeof payload?.message === "string" ? payload.message : null,
  };
};
