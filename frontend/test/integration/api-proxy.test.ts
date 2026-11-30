import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { createHmac } from "node:crypto";
import { GET, POST } from "@/app/api/[...path]/route";
const secret = "Synthetic-proxy-secret-at-least-32-characters";
const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubEnv("API_PROXY_ORIGIN", "https://api.example.test");
  vi.stubEnv("API_PROXY_SECRET", secret);
  vi.stubEnv("VERCEL", "");
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("same-origin API proxy", () => {
  it("forwards only the refresh cookie and signs client addressing without accepting spoofed proof", async () => {
    const headers = new Headers({ "Content-Type": "application/json" });
    headers.append(
      "set-cookie",
      "refresh_token=rotated; Path=/; HttpOnly; Secure; SameSite=Strict",
    );
    headers.append("set-cookie", "unrelated=private");
    fetchMock.mockResolvedValue(new Response('{"success":true}', { headers }));
    const response = await GET(
      new Request("https://apparts.example.test/api/v1/properties?page=2", {
        headers: {
          cookie: "unrelated=private; refresh_token=current",
          authorization: "Bearer synthetic-access-token",
          "x-lumavok-client-ip": "203.0.113.200",
          "x-lumavok-proxy-signature": "forged",
        },
      }),
    );
    const [target, options] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const forwarded = new Headers(options.headers);
    expect(target.href).toBe(
      "https://api.example.test/api/v1/properties?page=2",
    );
    expect(forwarded.get("cookie")).toBe("refresh_token=current");
    expect(forwarded.get("authorization")).toBe(
      "Bearer synthetic-access-token",
    );
    const timestamp = forwarded.get("x-lumavok-proxy-time")!;
    expect(forwarded.get("x-lumavok-client-ip")).toBe("127.0.0.1");
    expect(forwarded.get("x-lumavok-proxy-signature")).toBe(
      createHmac("sha256", secret)
        .update(`${timestamp}\nGET\n/api/v1/properties?page=2\n127.0.0.1`)
        .digest("hex"),
    );
    expect(response.headers.getSetCookie()).toHaveLength(1);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("forwards mutation origin and idempotency while retaining upstream errors and retry hints", async () => {
    fetchMock.mockResolvedValue(
      new Response('{"success":false}', {
        status: 429,
        headers: { "Retry-After": "60", "Content-Type": "application/json" },
      }),
    );
    const response = await POST(
      new Request("https://apparts.example.test/api/v1/viewings", {
        method: "POST",
        headers: {
          origin: "https://apparts.example.test",
          "content-type": "application/json",
          "idempotency-key": "synthetic-request-key",
        },
        body: '{"consent":true}',
      }),
    );
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get("origin")).toBe(
      "https://apparts.example.test",
    );
    expect(new Headers(options.headers).get("idempotency-key")).toBe(
      "synthetic-request-key",
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
  });
  it("does not proxy internal paths, missing configuration or oversized requests", async () => {
    expect(
      (
        await GET(
          new Request("https://apparts.example.test/api/internal/maintenance"),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await POST(
          new Request("https://apparts.example.test/api/v1/uploads/file", {
            method: "POST",
            headers: { "content-length": "5000000" },
            body: "small",
          }),
        )
      ).status,
    ).toBe(413);
    for (const origin of [
      "invalid-url",
      "https://username:password@api.example.test",
      "https://api.example.test/other",
    ]) {
      vi.stubEnv("API_PROXY_ORIGIN", origin);
      expect(
        (
          await GET(
            new Request("https://apparts.example.test/api/v1/properties"),
          )
        ).status,
      ).toBe(503);
    }
    vi.stubEnv("API_PROXY_SECRET", "");
    expect(
      (await GET(new Request("https://apparts.example.test/api/v1/properties")))
        .status,
    ).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("redacts upstream connection failures", async () => {
    fetchMock.mockRejectedValue(new Error("private token or upstream details"));
    const response = await GET(
      new Request("https://apparts.example.test/api/v1/properties"),
    );
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private token");
  });
});
