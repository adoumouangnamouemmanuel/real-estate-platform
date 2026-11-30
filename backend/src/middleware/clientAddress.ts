import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { Request } from "express";
import { getEnv } from "../config/env.js";
import { ForbiddenError } from "../utils/errors.js";

export function clientAddress(
  req: Pick<Request, "headers" | "method" | "originalUrl" | "ip">,
  config = {
    vercel: process.env.VERCEL === "1",
    secret: getEnv().API_PROXY_SECRET,
  },
) {
  const ip = req.headers["x-lumavok-client-ip"],
    timestamp = req.headers["x-lumavok-proxy-time"],
    signature = req.headers["x-lumavok-proxy-signature"];
  if (config.vercel && (ip || timestamp || signature)) {
    if (
      typeof ip !== "string" ||
      !isIP(ip) ||
      typeof timestamp !== "string" ||
      !/^\d{13}$/.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp)) > 60000 ||
      typeof signature !== "string" ||
      !/^[a-f0-9]{64}$/.test(signature) ||
      !config.secret
    )
      throw new ForbiddenError("Invalid proxy request");
    const expected = createHmac("sha256", config.secret)
      .update(`${timestamp}\n${req.method}\n${req.originalUrl}\n${ip}`)
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
      throw new ForbiddenError("Invalid proxy request");
    return ip;
  }
  const forwarded = req.headers["x-forwarded-for"];
  // Vercel overwrites this header. Never trust it on a self-hosted deployment.
  if (config.vercel && typeof forwarded === "string" && isIP(forwarded))
    return forwarded;
  return req.ip ?? "unknown";
}
