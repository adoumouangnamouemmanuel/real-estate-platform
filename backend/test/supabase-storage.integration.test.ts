import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import sharp from "sharp";
import { z } from "zod";
import { createApiFixture, envelope } from "./support/api-fixture.js";
let f: Awaited<ReturnType<typeof createApiFixture>>,
  server: Server,
  storageUrl: string;
const objects = new Map<string, Buffer>();
let failWrite = false,
  failDelete = false,
  authenticated = true;
before(
  async () => {
    server = createServer(async (req, res) => {
      const key = req.url!.split("/").pop()!;
      if (req.method === "POST" || req.method === "DELETE")
        authenticated &&=
          req.headers.authorization ===
            "Bearer Synthetic-supabase-service-role-key" &&
          req.headers.apikey === "Synthetic-supabase-service-role-key";
      if (req.method === "POST") {
        if (failWrite) {
          res.writeHead(503).end();
          return;
        }
        const parts: Buffer[] = [];
        for await (const part of req) parts.push(Buffer.from(part));
        objects.set(key, Buffer.concat(parts));
        res.writeHead(200).end("{}");
        return;
      }
      if (req.method === "DELETE") {
        if (failDelete) {
          res.writeHead(503).end();
          return;
        }
        objects.delete(key);
        res.writeHead(200).end("{}");
        return;
      }
      const bytes = objects.get(key);
      res
        .writeHead(bytes ? 200 : 404, { "Content-Type": "image/webp" })
        .end(bytes);
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address !== "string");
    storageUrl = `http://127.0.0.1:${address.port}`;
    Object.assign(process.env, {
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: storageUrl,
      SUPABASE_SERVICE_ROLE_KEY: "Synthetic-supabase-service-role-key",
      SUPABASE_STORAGE_BUCKET: "uploads",
    });
    f = await createApiFixture(0, { storageDriver: "supabase" });
  },
  { timeout: 120000 },
);
after(async () => {
  await f?.dispose();
  await new Promise<void>((resolve) => server?.close(() => resolve()));
});
async function upload() {
  const form = new FormData();
  const bytes = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  form.append(
    "file",
    new Blob([new Uint8Array(bytes)], { type: "image/png" }),
    "photo.png",
  );
  return f.request("/uploads/file", {
    method: "POST",
    token: f.sessionA.accessToken,
    form,
  });
}
const uploaded = z.object({ url: z.string(), publicId: z.string() });
test("validated uploads persist in Supabase-compatible storage and listing DTOs use its public URL", async () => {
  const result = await upload();
  assert.equal(result.status, 201);
  const item = envelope(uploaded).parse(result.body).data;
  assert.equal(
    item.url,
    `${storageUrl}/storage/v1/object/public/uploads/${item.publicId}`,
  );
  assert.equal((await fetch(item.url)).status, 200);
  assert.equal(
    await f.db.upload.count({
      where: { storageKey: item.publicId, ownerId: f.a.profile.id },
    }),
    1,
  );
  assert(authenticated);
  await f.db.propertyMedia.create({
    data: {
      propertyId: f.propertyA.id,
      url: `/uploads/${item.publicId}`,
      publicId: item.publicId,
      mediaType: "IMAGE",
      order: 0,
    },
  });
  const detail = await f.request(`/properties/${f.propertyA.id}`);
  assert.equal(
    envelope(z.object({ media: z.array(uploaded) })).parse(detail.body).data
      .media[0].url,
    item.url,
  );
  assert.equal(
    (
      await f.request(`/uploads/${item.publicId}`, {
        method: "DELETE",
        token: f.sessionA.accessToken,
      })
    ).status,
    409,
  );
});
test("storage failure does not create upload metadata and failed deletion retains ownership for retry", async () => {
  const before = await f.db.upload.count();
  failWrite = true;
  try {
    assert.equal((await upload()).status, 503);
  } finally {
    failWrite = false;
  }
  assert.equal(await f.db.upload.count(), before);
  const item = envelope(uploaded).parse((await upload()).body).data;
  assert.equal(
    (
      await f.request(`/uploads/${item.publicId}`, {
        method: "DELETE",
        token: f.sessionB.accessToken,
      })
    ).status,
    404,
  );
  failDelete = true;
  try {
    assert.equal(
      (
        await f.request(`/uploads/${item.publicId}`, {
          method: "DELETE",
          token: f.sessionA.accessToken,
        })
      ).status,
      503,
    );
  } finally {
    failDelete = false;
  }
  assert.equal(
    await f.db.upload.count({ where: { storageKey: item.publicId } }),
    1,
  );
  assert(objects.has(item.publicId));
  assert.equal(
    (
      await f.request(`/uploads/${item.publicId}`, {
        method: "DELETE",
        token: f.sessionA.accessToken,
      })
    ).status,
    200,
  );
  assert(!objects.has(item.publicId));
  assert.equal(
    await f.db.upload.count({ where: { storageKey: item.publicId } }),
    0,
  );
});
test("database insert failure removes the just-written storage object", async () => {
  const count = objects.size;
  await f.db.$executeRawUnsafe(
    "CREATE FUNCTION reject_test_upload() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic upload failure'; END $$",
  );
  await f.db.$executeRawUnsafe(
    "CREATE TRIGGER reject_test_upload BEFORE INSERT ON upload FOR EACH ROW EXECUTE FUNCTION reject_test_upload()",
  );
  try {
    assert.equal((await upload()).status, 500);
    assert.equal(objects.size, count);
  } finally {
    await f.db.$executeRawUnsafe("DROP TRIGGER reject_test_upload ON upload");
    await f.db.$executeRawUnsafe("DROP FUNCTION reject_test_upload()");
  }
});
