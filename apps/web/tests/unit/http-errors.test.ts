import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ErrorCodes } from "@hawya/shared";
import { AppError } from "../../src/lib/errors/app-error";
import { toErrorResponse } from "../../src/lib/errors/http";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../src/server/domain/errors";

describe("toErrorResponse", () => {
  it("maps DomainError subclasses to their exact HTTP status codes", async () => {
    const cases = [
      {
        err: new ValidationError("Bad input", { field: "name" }),
        status: 400,
        code: ErrorCodes.Validation,
      },
      { err: new NotFoundError("Missing item"), status: 404, code: ErrorCodes.NotFound },
      { err: new ForbiddenError("Denied"), status: 403, code: ErrorCodes.Forbidden },
      { err: new ConflictError("Already exists"), status: 409, code: ErrorCodes.Conflict },
    ];

    for (const testCase of cases) {
      const response = toErrorResponse(testCase.err);
      expect(response.status).toBe(testCase.status);
      const body = await response.json();
      expect(body.error.code).toBe(testCase.code);
      expect(body.error.message).toBe(testCase.err.message);
    }
  });

  it("maps AppError and ZodError accurately", async () => {
    const rateLimited = toErrorResponse(AppError.rateLimited("Slow down"));
    expect(rateLimited.status).toBe(429);

    const zodResult = z.object({ count: z.number() }).safeParse({ count: "nope" });
    if (zodResult.success) throw new Error("Expected Zod failure");
    const zodResponse = toErrorResponse(zodResult.error);
    expect(zodResponse.status).toBe(400);
    const zodBody = await zodResponse.json();
    expect(zodBody.error.code).toBe(ErrorCodes.Validation);
  });

  it("collapses unknown errors to 500 without leaking raw internals", async () => {
    const response = toErrorResponse(new Error("postgres://user:secret@db:5432/prod"));
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error.code).toBe(ErrorCodes.Internal);
    expect(body.error.message).toBe("Internal server error");
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});
