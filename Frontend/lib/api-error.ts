import axios from "axios";

type ApiErrorBody = {
  message?: string;
  errors?: Array<{ message?: string; field?: string }>;
};

/** Prefer backend `message` / validation errors; fall back to network hints. */
export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong"
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorBody | undefined;
    if (typeof data?.message === "string" && data.message.trim()) {
      return data.message;
    }
    const first = data?.errors?.[0]?.message;
    if (typeof first === "string" && first.trim()) {
      return first;
    }
    if (!error.response) {
      if (error.code === "ECONNABORTED") {
        return "Request timed out. Please try again.";
      }
      return "Cannot reach the server. Check that the backend is running and the API URL in settings is correct.";
    }
    if (error.response.status === 401) {
      return "Session expired. Please sign in again.";
    }
    if (error.response.status === 403) {
      return "You do not have permission to perform this action.";
    }
    if (error.response.status >= 500) {
      return "Server error. Please try again shortly.";
    }
    return fallback;
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallback;
}
