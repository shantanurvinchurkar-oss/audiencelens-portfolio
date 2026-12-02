/** Typed client for the AudienceLens FastAPI backend. Adds the sign-in token to requests. */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
export const TOKEN_KEY = "audiencelens.token";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event("audiencelens:auth"));
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Network error: the API is not reachable", 0);
  }
  if (res.status === 401 && token) {
    setToken(null); // expired or invalid: send the user back to sign-in
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(detail, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiPost = <T>(path: string, body: unknown) => request<T>("POST", path, body);
export const apiDelete = (path: string) => request<void>("DELETE", path);

export type SegmentSummary = {
  key: string;
  name: string;
  color: string;
  size: number;
  share: number | null;
};

export type DatasetSummary = {
  consumers: number;
  households: number;
  attributes: number;
  brands: number;
  reports: number;
  segments: SegmentSummary[];
};

export type Health = { status: string; database: string; ai_mode: "mock" | "live" };

export type CurrentUser = {
  id: number;
  email: string;
  display_name: string;
  role: string;
  role_label: string;
  capabilities: string[];
};

export type TokenResponse = { access_token: string; token_type: string; user: CurrentUser };
export const apiPatch = <T>(path: string, body: unknown) => request<T>("PATCH", path, body);
export const apiPut = <T>(path: string, body: unknown) => request<T>("PUT", path, body);

/** Downloads a file response (exports) and returns its name and size. */
export async function apiDownload(path: string): Promise<{ filename: string; bytes: number; serverMs: number | null }> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError("Network error: the API is not reachable", 0);
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(detail, res.status);
  }
  const blob = await res.blob();
  const filename = filenameFrom(res.headers.get("Content-Disposition")) ?? "audiencelens-export";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const ms = res.headers.get("X-Export-Ms");
  return { filename, bytes: blob.size, serverMs: ms ? Number(ms) : null };
}

export function filenameFrom(disposition: string | null): string | null {
  const m = disposition?.match(/filename="?([^";]+)"?/i);
  return m ? m[1] : null;
}
