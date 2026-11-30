import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { createApiFixture, envelope } from "./support/api-fixture.js";
import { z } from "zod";
let f: Awaited<ReturnType<typeof createApiFixture>>;
before(
  async () => {
    process.env.MAIL_ENABLED = "false";
    process.env.CRON_SECRET = "Synthetic-maintenance-secret-32-characters";
    f = await createApiFixture(0, { mailEnabled: false });
  },
  { timeout: 120000 },
);
after(async () => f?.dispose());
test("a mail-disabled deployment is ready but honestly disables email-dependent capabilities", async () => {
  assert.equal(
    (await fetch(f.url.replace("/api/v1", "/api/ready"))).status,
    200,
  );
  const result = await f.request("/capabilities");
  assert.deepEqual(
    envelope(
      z.object({
        viewingRequests: z.boolean(),
        passwordRecovery: z.boolean(),
        maxUploadBytes: z.number(),
      }),
    ).parse(result.body).data,
    {
      viewingRequests: false,
      passwordRecovery: false,
      maxUploadBytes: 10485760,
    },
  );
  assert.equal(
    (
      await f.request("/auth/forgot-password", {
        method: "POST",
        body: { email: f.client.email },
      })
    ).status,
    503,
  );
  assert.equal(
    (
      await f.request("/viewings", {
        method: "POST",
        key: randomUUID(),
        body: {
          propertyId: f.propertyA.id,
          clientName: "Guest",
          clientEmail: "guest@example.test",
          scheduledFor: new Date(Date.now() + 86400000).toISOString(),
          consent: true,
        },
      })
    ).status,
    503,
  );
  assert.equal(await f.db.passwordReset.count(), 0);
  assert.equal(await f.db.mailOutbox.count(), 0);
  assert.equal(await f.db.appointment.count(), 0);
});
test("maintenance requires the shared scheduler secret", async () => {
  const endpoint = f.url.replace("/api/v1", "/api/internal/maintenance");
  assert.equal((await fetch(endpoint)).status, 401);
  assert.equal(
    (await fetch(endpoint, { headers: { Authorization: "Bearer wrong" } }))
      .status,
    401,
  );
  assert.equal(
    (
      await fetch(endpoint, {
        headers: {
          Authorization: "Bearer Synthetic-maintenance-secret-32-characters",
        },
      })
    ).status,
    200,
  );
});
