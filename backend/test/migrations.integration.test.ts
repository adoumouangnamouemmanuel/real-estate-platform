import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  createTestDatabase,
  runPrisma,
  schemaFile,
} from "./support/database.js";
let database: Awaited<ReturnType<typeof createTestDatabase>>;
before(
  async () => {
    database = await createTestDatabase("empty");
    const initial = fileURLToPath(
      new URL(
        "../../database/full-database-design/migrations/20260629000000_init/migration.sql",
        import.meta.url,
      ),
    );
    assert.equal(
      runPrisma(
        ["db", "execute", "--url", database.url, "--file", initial],
        database.url,
      ),
      0,
    );
    const db = database.client;
    await db.$executeRaw`INSERT INTO "user" (id,email,password_hash,role) VALUES ('legacy-user','legacy@example.test','legacy-password-digest','PROPERTY_DEVELOPER'::"Role")`;
    await db.$executeRaw`INSERT INTO property_developer (id,user_id,whatsapp_number,phone_number,profile_image_url,profile_image_public_id,city,updated_at) VALUES ('legacy-provider','legacy-user','22600000000','22600000000','','','Ouagadougou',CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO notification (id,property_developer_id,type,title,message,is_read,read_at) VALUES ('read-notice','legacy-provider','PROPERTY_LIKED'::"NotificationType",'Historical title','Historical body',true,CURRENT_TIMESTAMP),('unread-notice','legacy-provider','PROPERTY_VIEWED_MILESTONE'::"NotificationType",'Unseen title','Unseen body',false,null)`;
    await db.$executeRaw`INSERT INTO refresh_token (id,user_id,token_hash,expires_at) VALUES ('legacy-token','legacy-user','$2b$legacy-bcrypt-digest',CURRENT_TIMESTAMP+INTERVAL '7 days')`;
    assert.equal(
      runPrisma(
        [
          "migrate",
          "resolve",
          "--applied",
          "20260629000000_init",
          "--schema",
          schemaFile,
        ],
        database.url,
      ),
      0,
    );
    assert.equal(
      runPrisma(["migrate", "deploy", "--schema", schemaFile], database.url),
      0,
    );
  },
  { timeout: 120000 },
);
after(async () => {
  await database?.dispose();
});
test("populated forward upgrade preserves user identity and notification meaning/read state", async () => {
  const db = database.client,
    user = await db.user.findUniqueOrThrow({ where: { id: "legacy-user" } });
  assert.equal(user.email, "legacy@example.test");
  assert.equal(user.fullName, null);
  assert.equal(user.passwordHash, "legacy-password-digest");
  const read = await db.notification.findUniqueOrThrow({
      where: { id: "read-notice" },
    }),
    unread = await db.notification.findUniqueOrThrow({
      where: { id: "unread-notice" },
    });
  assert.equal(read.type, "PROPERTY_LIKED");
  assert.equal(read.message, "Historical body");
  assert.equal(read.status, "READ");
  assert(read.readAt);
  assert.equal(unread.type, "PROPERTY_VIEWED_MILESTONE");
  assert.equal(unread.status, "UNREAD");
  assert.equal(unread.readAt, null);
  assert(
    (await db.refreshToken.findUniqueOrThrow({ where: { id: "legacy-token" } }))
      .revokedAt,
  );
});
test("legacy and new notification writes keep both read-state representations synchronized", async () => {
  const db = database.client;
  await db.notification.update({
    where: { id: "unread-notice" },
    data: { isRead: true },
  });
  assert.equal(
    (
      await db.notification.findUniqueOrThrow({
        where: { id: "unread-notice" },
      })
    ).status,
    "READ",
  );
  await db.notification.update({
    where: { id: "unread-notice" },
    data: { status: "UNREAD" },
  });
  assert.equal(
    (
      await db.notification.findUniqueOrThrow({
        where: { id: "unread-notice" },
      })
    ).isRead,
    false,
  );
});
test("upgraded database matches the full Prisma schema without a push or reset", () => {
  assert.equal(
    runPrisma(
      [
        "migrate",
        "diff",
        "--from-url",
        database.url,
        "--to-schema-datamodel",
        schemaFile,
        "--exit-code",
      ],
      database.url,
    ),
    0,
  );
});
