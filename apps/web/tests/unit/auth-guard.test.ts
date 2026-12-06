import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { uuidSchema } from "@hawya/shared";
import { DEV_SESSION_COOKIE, StubAuthService } from "../../src/modules/auth/services";
import { proxy } from "../../src/proxy";

describe("dashboard auth guard and StubAuthService", () => {
  it("StubAuthService produces deterministic RFC 4122 UUIDs and signs out", async () => {
    const auth = new StubAuthService();
    expect(await auth.getSession()).toBeNull();

    const signedUp = await auth.signUp({
      email: "Owner@Example.com",
      password: "password123",
      fullName: "Owner",
    });
    expect(signedUp.error).toBeNull();
    expect(signedUp.user).not.toBeNull();
    expect(uuidSchema.safeParse(signedUp.user?.id).success).toBe(true);
    expect((await auth.getSession())?.email).toBe("owner@example.com");

    await auth.signOut();
    expect(await auth.getSession()).toBeNull();
  });

  it("redirects unauthenticated dashboard requests to /login with next parameter", async () => {
    const request = new NextRequest("http://localhost:3000/dashboard/brands?tab=fonts");
    const response = await proxy(request);
    expect(response.status).toBe(307);
    const location = response.headers.get("location");
    expect(location).toBe(
      "http://localhost:3000/login?next=%2Fdashboard%2Fbrands%3Ftab%3Dfonts",
    );
  });

  it("allows dashboard requests carrying a valid dev session cookie", async () => {
    const request = new NextRequest("http://localhost:3000/dashboard/brands", {
      headers: {
        cookie: `${DEV_SESSION_COOKIE}=${encodeURIComponent(
          JSON.stringify({
            id: "11111111-1111-4111-8111-111111111111",
            email: "dev@example.com",
            fullName: "Dev",
          }),
        )}`,
      },
    });
    const response = await proxy(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});
