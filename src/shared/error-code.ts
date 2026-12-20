export type SafeErrorCategory =
  | "timeout"
  | "aborted"
  | "permission_denied"
  | "not_found"
  | "network_error"
  | "invalid_json"
  | "validation_error"
  | "process_error"
  | "unknown_error";

const NODE_CODE_CATEGORIES: Readonly<Record<string, SafeErrorCategory>> = {
  ETIMEDOUT: "timeout",
  ESOCKETTIMEDOUT: "timeout",
  ABORT_ERR: "aborted",
  EACCES: "permission_denied",
  EPERM: "permission_denied",
  ENOENT: "not_found",
  ECONNREFUSED: "network_error",
  ECONNRESET: "network_error",
  EHOSTUNREACH: "network_error",
  ENETUNREACH: "network_error",
  ENOTFOUND: "network_error",
  EAI_AGAIN: "network_error",
  EPIPE: "network_error",
};

/**
 * Map an arbitrary thrown value to a static allowlisted category. Never reads
 * or returns raw error messages, stack traces, URLs, paths, or inputs.
 */
export function classifyErrorCategory(error: unknown): SafeErrorCategory {
  if (error !== null && typeof error === "object") {
    if ("killed" in error && error.killed === true) return "timeout";
    if ("code" in error && typeof error.code === "string") {
      const mapped = Object.hasOwn(NODE_CODE_CATEGORIES, error.code)
        ? NODE_CODE_CATEGORIES[error.code]
        : undefined;
      if (mapped !== undefined) return mapped;
    }
    if ("name" in error && typeof error.name === "string") {
      if (error.name === "TimeoutError") return "timeout";
      if (error.name === "AbortError") return "aborted";
      if (error.name === "SyntaxError") return "invalid_json";
      if (error.name === "ZodError") return "validation_error";
    }
    if ("status" in error && typeof error.status === "number") {
      return "process_error";
    }
    if ("exitCode" in error && typeof error.exitCode === "number") {
      return "process_error";
    }
  }
  return "unknown_error";
}

/** Attach a static, secret-safe error code without altering the error message or attaching a raw cause. */
export function withErrorCode<E extends Error>(
  error: E,
  code: string,
): E & { readonly code: string } {
  return Object.assign(error, { code });
}
