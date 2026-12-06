import { describe, expect, it } from "vitest";
import { ErrorCodes } from "@hawya/shared";
import { AppError } from "../../src/lib/errors/app-error";

describe("AppError", () => {
  it("maps codes to HTTP statuses", () => {
    expect(AppError.validation("bad").status).toBe(400);
    expect(AppError.unauthorized().status).toBe(401);
    expect(AppError.forbidden().status).toBe(403);
    expect(AppError.notFound().status).toBe(404);
    expect(AppError.rateLimited().status).toBe(429);
    expect(AppError.internal().status).toBe(500);
  });

  it("serializes without leaking internals", () => {
    const error = AppError.provider("provider failed", { provider: "openai" });
    expect(error.toJSON().code).toBe(ErrorCodes.ProviderError);
    expect(error.toJSON().message).toBe("provider failed");
  });

  it("preserves a cause for server logging", () => {
    const cause = new Error("underlying");
    const error = AppError.internal("masked", cause);
    expect(error.cause).toBe(cause);
  });
});
