import { getStoredLanguage } from "./locale";
import { translateUi } from "./ui-text";
import { isAxiosError } from "axios";

import type { ApiResponse } from "@/types";

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

/** Extracts a user-facing message from an API failure, falling back for unexpected shapes. */
export function getErrorMessage(error: unknown): string {
  if (isAxiosError<ApiResponse<unknown>>(error)) {
    if (!error.response && error.code === "ERR_NETWORK")
      return translateUi(
        "Unable to connect. Check your internet connection and retry.",
        getStoredLanguage(),
      );
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")
      return translateUi(
        "The request timed out. Please try again.",
        getStoredLanguage(),
      );
    return translateUi(
      error.response?.data?.message ?? error.message ?? FALLBACK_MESSAGE,
      getStoredLanguage(),
    );
  }

  if (error instanceof Error) {
    return translateUi(error.message, getStoredLanguage());
  }

  return translateUi(FALLBACK_MESSAGE, getStoredLanguage());
}
