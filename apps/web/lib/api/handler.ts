import "server-only";
import { ApiError, type ApiSuccess } from "@avp/validation";
import { ForbiddenError } from "@avp/auth";
import { NextResponse } from "next/server";
import { logger } from "../logger";

export function ok<T>(data: T, init?: { status?: number; meta?: Record<string, unknown> }) {
  const body: ApiSuccess<T> = { success: true, data, ...(init?.meta ? { meta: init.meta } : {}) };
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: { "cache-control": "no-store" },
  });
}

/** Wraps a route handler with the standard error envelope. Unknown errors never leak details. */
export function apiRoute<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      const apiError =
        err instanceof ApiError
          ? err
          : err instanceof ForbiddenError
            ? new ApiError("FORBIDDEN", "You do not have permission to perform this action.")
            : undefined;
      if (apiError) {
        return NextResponse.json(apiError.toBody(), { status: apiError.status });
      }
      logger.error(
        { err: err instanceof Error ? { message: err.message, stack: err.stack } : err },
        "unhandled API error",
      );
      const internal = new ApiError("INTERNAL_ERROR", "Something went wrong.");
      return NextResponse.json(internal.toBody(), { status: internal.status });
    }
  };
}

/** Reads a JSON body; malformed JSON is a validation error, not a 500. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("VALIDATION_FAILED", "Request body must be valid JSON.");
  }
}
