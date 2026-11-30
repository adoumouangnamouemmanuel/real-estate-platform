import assert from "node:assert/strict";
import { test } from "node:test";
import { createHmac } from "node:crypto";
import { clientAddress } from "../src/middleware/clientAddress.js";
const secret = "Synthetic-proxy-secret-at-least-32-characters";
const request = {
  headers: { "x-forwarded-for": "198.51.100.8" },
  method: "POST",
  originalUrl: "/api/v1/auth/login",
  ip: "127.0.0.1",
};
test("self-hosted requests do not trust arbitrary forwarded client addresses", () => {
  assert.equal(clientAddress(request, { vercel: false, secret }), "127.0.0.1");
  assert.equal(
    clientAddress(request, { vercel: true, secret }),
    "198.51.100.8",
  );
});
test("proxy addresses require a current signature bound to method and path", () => {
  const timestamp = String(Date.now()),
    ip = "203.0.113.12";
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}\nPOST\n${request.originalUrl}\n${ip}`)
    .digest("hex");
  const signed = {
    ...request,
    headers: {
      "x-lumavok-client-ip": ip,
      "x-lumavok-proxy-time": timestamp,
      "x-lumavok-proxy-signature": signature,
    },
  };
  assert.equal(clientAddress(signed, { vercel: true, secret }), ip);
  assert.throws(
    () => clientAddress({ ...signed, method: "GET" }, { vercel: true, secret }),
    /Invalid proxy/,
  );
  assert.throws(
    () =>
      clientAddress(
        { ...signed, originalUrl: "/api/v1/viewings" },
        { vercel: true, secret },
      ),
    /Invalid proxy/,
  );
  assert.throws(
    () =>
      clientAddress(
        {
          ...signed,
          headers: {
            ...signed.headers,
            "x-lumavok-proxy-time": String(Date.now() - 120000),
          },
        },
        { vercel: true, secret },
      ),
    /Invalid proxy/,
  );
  assert.throws(
    () =>
      clientAddress(
        {
          ...signed,
          headers: { ...signed.headers, "x-lumavok-proxy-signature": "forged" },
        },
        { vercel: true, secret },
      ),
    /Invalid proxy/,
  );
});
