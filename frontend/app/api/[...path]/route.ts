import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function proxy(request: Request) {
  const source = new URL(request.url);
  if (!source.pathname.startsWith("/api/v1/"))
    return Response.json(
      { success: false, message: "Not found" },
      { status: 404 },
    );
  const origin = process.env.API_PROXY_ORIGIN,
    secret = process.env.API_PROXY_SECRET;
  if (!origin || !secret || secret.length < 32)
    return Response.json(
      { success: false, message: "API proxy is not configured" },
      { status: 503 },
    );
  let destination: URL;
  try {
    destination = new URL(origin);
  } catch {
    return Response.json(
      { success: false, message: "API proxy is not configured" },
      { status: 503 },
    );
  }
  if (
    destination.protocol !== "https:" ||
    destination.username ||
    destination.password ||
    destination.pathname !== "/" ||
    destination.search ||
    destination.hash
  )
    return Response.json(
      { success: false, message: "API proxy is not configured" },
      { status: 503 },
    );
  destination.pathname = source.pathname;
  destination.search = source.search;
  const headers = new Headers();
  for (const name of [
    "authorization",
    "content-type",
    "accept",
    "accept-language",
    "origin",
    "idempotency-key",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const cookieName = process.env.AUTH_COOKIE_NAME ?? "refresh_token";
  const refreshCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${cookieName}=`));
  if (refreshCookie) headers.set("cookie", refreshCookie);
  const platformIp =
    process.env.VERCEL === "1"
      ? request.headers.get("x-forwarded-for")
      : "127.0.0.1";
  if (!platformIp || !isIP(platformIp))
    return Response.json(
      { success: false, message: "Client address unavailable" },
      { status: 503 },
    );
  const timestamp = String(Date.now());
  headers.set("x-lumavok-client-ip", platformIp);
  headers.set("x-lumavok-proxy-time", timestamp);
  headers.set(
    "x-lumavok-proxy-signature",
    createHmac("sha256", secret)
      .update(
        `${timestamp}\n${request.method}\n${destination.pathname}${destination.search}\n${platformIp}`,
      )
      .digest("hex"),
  );
  const maxBytes = 3.5 * 1024 * 1024;
  if (Number(request.headers.get("content-length")) > maxBytes)
    return Response.json(
      { success: false, message: "Upload is too large" },
      { status: 413 },
    );
  try {
    const body = ["GET", "HEAD"].includes(request.method)
      ? undefined
      : await request.arrayBuffer();
    if (body && body.byteLength > maxBytes)
      return Response.json(
        { success: false, message: "Upload is too large" },
        { status: 413 },
      );
    const upstream = await fetch(destination, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(25000),
    });
    const responseHeaders = new Headers({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    });
    for (const name of [
      "content-type",
      "content-language",
      "x-request-id",
      "retry-after",
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) {
      if (cookie.startsWith(`${cookieName}=`))
        responseHeaders.append("set-cookie", cookie);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      {
        success: false,
        message: "The service is temporarily unavailable. Please retry.",
      },
      { status: 503 },
    );
  }
}
export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as OPTIONS,
  proxy as HEAD,
};
