import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "../../config/env.js";
import { ApiError } from "../../utils/errors.js";

export function localUploadRoot() {
  return path.resolve(getEnv().UPLOAD_DIR);
}
function objectUrl(key: string, publicRead = false) {
  const env = getEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new ApiError(
      503,
      "Image storage is not configured.",
      "STORAGE_UNAVAILABLE",
    );
  return `${env.SUPABASE_URL.replace(/\/$/, "")}/storage/v1/object/${publicRead ? "public/" : ""}${env.SUPABASE_STORAGE_BUCKET}/${encodeURIComponent(key)}`;
}
export function uploadUrl(key: string) {
  return getEnv().STORAGE_DRIVER === "supabase"
    ? objectUrl(key, true)
    : `${getEnv().PUBLIC_API_URL}/uploads/${key}`;
}
async function storageRequest(
  key: string,
  method: "POST" | "DELETE",
  bytes?: Buffer,
) {
  const secret = getEnv().SUPABASE_SERVICE_ROLE_KEY!;
  let response: Response;
  try {
    response = await fetch(objectUrl(key), {
      method,
      headers: {
        Authorization: `Bearer ${secret}`,
        apikey: secret,
        "Content-Type": "image/webp",
        "x-upsert": "false",
        "cache-control": "3600",
      },
      body: bytes ? new Uint8Array(bytes) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new ApiError(
      503,
      "Image storage is temporarily unavailable. Please retry.",
      "STORAGE_UNAVAILABLE",
    );
  }
  if (!response.ok && !(method === "DELETE" && response.status === 404))
    throw new ApiError(
      503,
      "Image storage is temporarily unavailable. Please retry.",
      "STORAGE_UNAVAILABLE",
    );
}
export async function storeImage(key: string, bytes: Buffer) {
  if (getEnv().STORAGE_DRIVER === "supabase")
    return storageRequest(key, "POST", bytes);
  await mkdir(localUploadRoot(), { recursive: true });
  await writeFile(path.join(localUploadRoot(), key), bytes, { flag: "wx" });
}
export async function removeImage(key: string) {
  if (getEnv().STORAGE_DRIVER === "supabase")
    return storageRequest(key, "DELETE");
  await rm(path.join(localUploadRoot(), key), { force: true });
}
