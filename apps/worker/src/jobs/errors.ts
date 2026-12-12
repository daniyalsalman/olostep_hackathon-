import { OlostepError } from "@avp/olostep";

/** Errors that retrying cannot fix (bad input, missing business). The queue must not retry. */
export class PermanentJobError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PermanentJobError";
  }
}

export interface JobErrorInfo {
  code: string;
  message: string;
  retryable: boolean;
}

/** Safe, storable description of a failure (never includes provider payloads or secrets). */
export function errorInfo(err: unknown): JobErrorInfo {
  if (err instanceof PermanentJobError) {
    return { code: err.code, message: err.message, retryable: false };
  }
  if (err instanceof OlostepError) {
    return {
      code: err.code || `OLOSTEP_${err.status}`,
      message: err.message,
      retryable: err.retryable,
    };
  }
  return {
    code: "INTERNAL",
    message: "Unexpected error while processing the job",
    retryable: true,
  };
}

/** Rethrow policy: non-retryable failures become PermanentJobError so the queue stops retrying. */
export function toQueueError(err: unknown, info: JobErrorInfo): unknown {
  return err instanceof PermanentJobError || info.retryable
    ? err
    : new PermanentJobError(info.code, info.message);
}
