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
export function isSessionExpired(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    [401, 403].includes(error.response?.status ?? 0)
  );
}
export function refreshSession(): Promise<ReturnType<typeof parseAuthSession>> {
  if (!refreshing) {
    const revision = useAuthStore.getState().authRevision;
    const restore = () =>
      axios
        .post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          {
            withCredentials: true,
            timeout: 15000,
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
          if (useAuthStore.getState().authRevision !== revision)
            throw new axios.CanceledError("Session changed while refreshing");
          useAuthStore.getState().setAuth(session.user, session.accessToken);
          return session;
        });
    // The HttpOnly cookie is shared across tabs; serialize its single-use rotation.
    refreshing = Promise.resolve(
      typeof navigator !== "undefined" && navigator.locks
        ? navigator.locks.request("lumavok-session-refresh", restore)
        : restore(),
    ).finally(() => {
      refreshing = null;
    });
  }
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
    const current = useAuthStore.getState();
    const sentToken = request.headers.Authorization;
    if (current.accessToken && sentToken !== `Bearer ${current.accessToken}`) {
      request.headers.Authorization = `Bearer ${current.accessToken}`;
      return api(request);
    }
    const revision = current.authRevision;
    try {
      const session = await refreshSession();
      request.headers.Authorization = `Bearer ${session.accessToken}`;
      return api(request);
    } catch (refreshError) {
      if (
        isSessionExpired(refreshError) &&
        useAuthStore.getState().authRevision === revision
      )
        useAuthStore.getState().clearAuth();
      return Promise.reject(refreshError);
    }
  },
);
