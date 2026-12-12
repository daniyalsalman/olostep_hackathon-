import type { ApiErrorCode, ApiResponse } from "@avp/validation";

/** Error thrown by the browser API client; mirrors the server error envelope. */
export class ApiClientError extends Error {
  constructor(
    public readonly code: ApiErrorCode | "NETWORK_ERROR",
    message: string,
    public readonly status: number,
    public readonly issues: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

/** Calls a same-origin /api/v1 endpoint and unwraps the success envelope. */
export async function apiFetch<T>(path: `/api/v1/${string}`, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiClientError(
      "NETWORK_ERROR",
      "Could not reach the server. Check your connection.",
      0,
    );
  }
  let body: ApiResponse<T> | undefined;
  try {
    body = (await res.json()) as ApiResponse<T>;
  } catch {
    body = undefined;
  }
  if (body?.success) return body.data;
  if (body && !body.success) {
    throw new ApiClientError(body.error.code, body.error.message, res.status, body.error.issues);
  }
  throw new ApiClientError("INTERNAL_ERROR", "Unexpected response from the server.", res.status);
}
