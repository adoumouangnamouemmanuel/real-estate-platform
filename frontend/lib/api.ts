import { getStoredLanguage } from "@/lib/locale";
import axios, { AxiosError } from "axios";
import { API_BASE_URL } from "@/constants/config";
import { useAuthStore } from "@/store/authStore";
import { parseAuthSession } from "@/lib/authSession";
export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});
api.interceptors.request.use((config) => {
  config.headers["Accept-Language"] = getStoredLanguage();
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
declare module "axios" {
  export interface InternalAxiosRequestConfig {
    _retried?: boolean;
  }
}
let refreshing: Promise<ReturnType<typeof parseAuthSession>> | null = null;
export function refreshSession() {
  if (!refreshing)
    refreshing = axios
      .post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: { "Accept-Language": getStoredLanguage() },
        },
      )
      .then((response) => {
        const body: unknown = response.data;
        if (!body || typeof body !== "object" || !("data" in body))
          throw new Error("Invalid session response");
        return parseAuthSession(body.data);
      })
      .then((session) => {
        useAuthStore.getState().setAuth(session.user, session.accessToken);
        return session;
      })
      .finally(() => {
        refreshing = null;
      });
  return refreshing;
}
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config;
    if (
      error.response?.status !== 401 ||
      !request ||
      request._retried ||
      request.url?.startsWith("/auth/")
    )
      return Promise.reject(error);
    request._retried = true;
    try {
      const session = await refreshSession();
      request.headers.Authorization = `Bearer ${session.accessToken}`;
      return api(request);
    } catch (refreshError) {
      useAuthStore.getState().clearAuth();
      return Promise.reject(refreshError);
    }
  },
);
