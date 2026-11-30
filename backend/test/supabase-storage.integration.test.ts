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

const accountImage = z.object({
  user: z.object({ avatarUrl: z.string().optional() }),
  provider: z.object({ logoUrl: z.string().optional() }).nullable(),
});
async function profileUpload(
  kind: string,
  token = f.sessionA.accessToken,
  bytes?: Buffer,
  extra?: string,
) {
  const form = new FormData();
  const image =
    bytes ??
    (await sharp({
      create: { width: 64, height: 48, channels: 4, background: "#125a88" },
    })
      .png()
      .toBuffer());
  form.append(
    "file",
    new Blob([new Uint8Array(image)], { type: "image/png" }),
    "profile.png",
  );
  if (extra) form.append("ownerId", extra);
  return f.request(`/account/images/${kind}`, { method: "POST", token, form });
}

test("profile images require authentication, reject ownership inputs and validate decoded content", async () => {
  const count = objects.size;
  assert.equal(
    (await f.request("/account/images/avatar", { method: "POST" })).status,
    401,
  );
  assert.equal(
    (
      await profileUpload(
        "avatar",
        f.sessionA.accessToken,
        undefined,
        f.b.user.id,
      )
    ).status,
    400,
  );
  assert.equal((await profileUpload("unknown")).status, 400);
  assert.equal(
    (
      await profileUpload(
        "avatar",
        f.sessionA.accessToken,
        Buffer.from("<svg onload='alert(1)'/>"),
      )
    ).status,
    400,
  );
  assert.equal(
    (await profileUpload("logo", f.clientSession.accessToken)).status,
    403,
  );
  assert.equal(objects.size, count);
});

test("personal avatars are isolated from company logos and use Supabase public URLs", async () => {
  const result = await profileUpload("avatar", f.clientSession.accessToken);
  assert.equal(result.status, 201);
  const data = envelope(accountImage).parse(result.body).data;
  assert(
    data.user.avatarUrl?.startsWith(
      storageUrl + "/storage/v1/object/public/uploads/",
    ),
  );
  assert.equal(data.provider, null);
  assert.equal((await fetch(data.user.avatarUrl!)).status, 200);
  const stored = await f.db.user.findUniqueOrThrow({
    where: { id: f.client.id },
  });
  assert(stored.avatarPublicId);
  assert.equal(
    (await sharp(objects.get(stored.avatarPublicId)!).metadata()).format,
    "webp",
  );
  assert.equal(
    (await f.db.user.findUniqueOrThrow({ where: { id: f.b.user.id } }))
      .avatarPublicId,
    null,
  );
  assert.equal(
    (
      await f.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: f.a.profile.id },
      })
    ).profileImagePublicId,
    "",
  );
});

test("attached company logos survive cleanup, are public, and cannot be deleted as unattached listing files", async () => {
  const result = await profileUpload("logo");
  assert.equal(result.status, 201);
  const logo = (
    await f.db.propertyDeveloper.findUniqueOrThrow({
      where: { id: f.a.profile.id },
    })
  ).profileImagePublicId;
  assert(objects.has(logo));
  assert.equal(
    (
      await f.request(`/uploads/${logo}`, {
        method: "DELETE",
        token: f.sessionA.accessToken,
      })
    ).status,
    409,
  );
  await f.db.upload.update({
    where: { storageKey: logo },
    data: { createdAt: new Date(Date.now() - 172800000) },
  });
  const { cleanupUnattachedUploads } =
    await import("../src/modules/uploads/upload.service.js");
  await cleanupUnattachedUploads();
  assert(objects.has(logo));
  const publicProfile = envelope(z.object({ logoUrl: z.string() })).parse(
    (await f.request(`/developers/${f.a.profile.id}`)).body,
  ).data;
  assert.equal(
    publicProfile.logoUrl,
    envelope(accountImage).parse(result.body).data.provider?.logoUrl,
  );
  assert.equal(
    (
      await f.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: f.a.profile.id },
      })
    ).approvalStatus,
    "APPROVED",
  );
});

test("avatar replacement deletes the obsolete object and removal returns the initials fallback", async () => {
  const old = (
    await f.db.user.findUniqueOrThrow({ where: { id: f.client.id } })
  ).avatarPublicId!;
  assert.equal(
    (await profileUpload("avatar", f.clientSession.accessToken)).status,
    201,
  );
  assert(!objects.has(old));
  assert.equal(await f.db.upload.count({ where: { storageKey: old } }), 0);
  const current = (
    await f.db.user.findUniqueOrThrow({ where: { id: f.client.id } })
  ).avatarPublicId!;
  assert.equal(
    (
      await f.request("/account/images/avatar", {
        method: "DELETE",
        token: f.clientSession.accessToken,
      })
    ).status,
    200,
  );
  assert(!objects.has(current));
  assert.equal(
    (await f.db.user.findUniqueOrThrow({ where: { id: f.client.id } }))
      .avatarPublicId,
    null,
  );
});

test("storage and audit failures preserve the previous logo and roll back the new image", async () => {
  const old = (
    await f.db.propertyDeveloper.findUniqueOrThrow({
      where: { id: f.a.profile.id },
    })
  ).profileImagePublicId;
  const count = objects.size;
  failWrite = true;
  try {
    assert.equal((await profileUpload("logo")).status, 503);
  } finally {
    failWrite = false;
  }
  await f.db.$executeRawUnsafe(
    "CREATE FUNCTION reject_image_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action = 'ACCOUNT_IMAGE_UPDATE' THEN RAISE EXCEPTION 'synthetic audit failure'; END IF; RETURN NEW; END $$",
  );
  await f.db.$executeRawUnsafe(
    "CREATE TRIGGER reject_image_audit BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION reject_image_audit()",
  );
  try {
    assert.equal((await profileUpload("logo")).status, 500);
  } finally {
    await f.db.$executeRawUnsafe(
      "DROP TRIGGER reject_image_audit ON audit_event",
    );
    await f.db.$executeRawUnsafe("DROP FUNCTION reject_image_audit()");
  }
  assert.equal(
    (
      await f.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: f.a.profile.id },
      })
    ).profileImagePublicId,
    old,
  );
  assert.equal(objects.size, count);
  assert(objects.has(old));
});
