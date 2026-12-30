import { ZodError } from "zod";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNAUTHORIZED"
  | "DATABASE_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fields?: Record<string, string[]> } };

/**
 * Convert any thrown value into a safe, client-facing ActionResult error
 * without exposing stack traces, SQL, or connection strings.
 */
export function toActionError(error: unknown): ActionResult<never> {
  if (error instanceof AppError) {
    return {
      ok: false,
      error: { code: error.code, message: error.message },
    };
  }

  if (error instanceof ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "_root";
      fields[key] = fields[key] ?? [];
      fields[key].push(issue.message);
    }
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input provided.",
        fields,
      },
    };
  }

  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    const prismaCode = (error as { code: string }).code;
    if (prismaCode === "P2002") {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "A record with these details already exists." },
      };
    }
    if (prismaCode === "P2025") {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "The requested record was not found." },
      };
    }
  }

  // Log only the error type: Prisma/DB errors can include connection strings,
  // SQL, or host details that must never reach logs or the client.
  console.error("[ServerError]", error instanceof Error ? error.name : "Unknown error");

  return {
    ok: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred. Please try again.",
    },
  };
}
