import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  createApiFixture,
  envelope,
  sessionSchema,
} from "./support/api-fixture.js";
let f: Awaited<ReturnType<typeof createApiFixture>>;
before(
  async () => {
    f = await createApiFixture();
  },
  { timeout: 120000 },
);
after(async () => {
  await f?.dispose();
});
const idSchema = z.object({ id: z.string() });
test("guest management capabilities expire, scope changes, and persist one history per action", async () => {
  const { tokenHash } = await import("../src/utils/auth.js");
  const token = "ab".repeat(32);
  const row = await f.db.appointment.create({
    data: {
      propertyId: f.propertyA.id,
      propertyDeveloperId: f.a.profile.id,
      clientName: "Private guest",
      clientEmail: "private@example.test",
      scheduledFor: new Date(Date.now() + 86400000),
      managementHash: tokenHash(token),
      managementExpiresAt: new Date(Date.now() + 172800000),
    },
  });
  const read = await f.request(`/viewings/manage/${token}`);
  assert.equal(read.status, 200);
  assert(!JSON.stringify(read.body).includes("private@example.test"));
  assert.equal(
    (
      await f.request(`/viewings/manage/${token}`, {
        method: "PATCH",
        body: { status: "COMPLETED" },
      })
    ).status,
    400,
  );
  const nextTime = new Date(Date.now() + 3 * 86400000).toISOString();
  assert.equal(
    (
      await f.request(`/viewings/manage/${token}`, {
        method: "PATCH",
        body: { scheduledFor: nextTime },
      })
    ).status,
    200,
  );
  const cancel = () =>
    f.request(`/viewings/manage/${token}`, {
      method: "PATCH",
      body: { status: "CANCELLED" },
    });
  assert.equal((await cancel()).status, 200);
  assert.equal((await cancel()).status, 200);
  assert.equal(
    await f.db.appointmentHistory.count({ where: { appointmentId: row.id } }),
    2,
  );
  await f.db.appointment.update({
    where: { id: row.id },
    data: { managementExpiresAt: new Date(Date.now() - 1000) },
  });
  assert.equal((await f.request(`/viewings/manage/${token}`)).status, 404);
  assert.equal((await cancel()).status, 404);
});
test("guest viewing requests are idempotent, private, validated, and create notification/history atomically", async () => {
  const input = {
    propertyId: f.propertyA.id,
    clientName: "Guest",
    clientEmail: `guest-${randomUUID()}@example.test`,
    scheduledFor: new Date(Date.now() + 86400000).toISOString(),
    consent: true,
  };
  const key = randomUUID();
  const responses = await Promise.all([
    f.request("/viewings", { method: "POST", key, body: input }),
    f.request("/viewings", { method: "POST", key, body: input }),
  ]);
  assert(responses.every((r) => r.status === 202));
  assert.equal(
    await f.db.appointment.count({ where: { clientEmail: input.clientEmail } }),
    1,
  );
  const row = await f.db.appointment.findFirstOrThrow({
    where: { clientEmail: input.clientEmail },
    include: { history: true },
  });
  assert.equal(row.clientUserId, null);
  assert.equal(row.history.length, 1);
  assert(row.managementHash);
  assert(!JSON.stringify(responses[0].body).includes(row.managementHash));
  assert.equal(
    (
      await f.request("/viewings", {
        method: "POST",
        key,
        body: { ...input, clientName: "Other" },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.request("/viewings", {
        method: "POST",
        key: randomUUID(),
        body: { ...input, scheduledFor: "invalid" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await f.request("/viewings", {
        method: "POST",
        key: randomUUID(),
        body: {
          ...input,
          scheduledFor: new Date(Date.now() - 1000).toISOString(),
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await f.request("/viewings", {
        method: "POST",
        key: randomUUID(),
        body: { ...input, consent: false },
      })
    ).status,
    400,
  );
  assert.equal(
    (await f.request(`/viewings/manage/${row.managementHash}`)).status,
    404,
  );
});

test("appointment pagination is bounded and concurrent terminal transitions cannot corrupt history", async () => {
  const ids: string[] = [];
  for (let i = 0; i < 4; i++)
    ids.push(
      (
        await f.db.appointment.create({
          data: {
            propertyId: f.propertyB.id,
            propertyDeveloperId: f.b.profile.id,
            clientName: "Pagination guest",
            clientUserId: f.client.id,
            scheduledFor: new Date(Date.now() + (i + 1) * 86400000),
          },
        })
      ).id,
    );
  const page = z.object({
    items: z.array(z.object({ id: z.string() })),
    total: z.number(),
  });
  const first = envelope(page).parse(
    (
      await f.request("/developers/me/appointments?page=1&pageSize=2", {
        token: f.sessionB.accessToken,
      })
    ).body,
  ).data;
  const second = envelope(page).parse(
    (
      await f.request("/developers/me/appointments?page=2&pageSize=2", {
        token: f.sessionB.accessToken,
      })
    ).body,
  ).data;
  assert.equal(first.items.length, 2);
  assert.equal(second.items.length, 2);
  assert.equal(first.total, 4);
  assert(!first.items.some((a) => second.items.some((b) => a.id === b.id)));
  const id = ids[0];
  await f.request(`/developers/me/appointments/${id}/status`, {
    method: "PATCH",
    token: f.sessionB.accessToken,
    body: { status: "CONFIRMED" },
  });
  const results = await Promise.all(
    ["COMPLETED", "CANCELLED"].map((status) =>
      f.request(`/developers/me/appointments/${id}/status`, {
        method: "PATCH",
        token: f.sessionB.accessToken,
        body: { status },
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    await f.db.appointmentHistory.count({ where: { appointmentId: id } }),
    2,
  );
});

test("reports can be submitted and resolved only by admins with immutable audit events", async () => {
  assert.equal(
    (
      await f.request("/reports", {
        method: "POST",
        body: {
          targetType: "PROPERTY",
          targetId: "unknown",
          reason: "Missing information",
        },
      })
    ).status,
    404,
  );
  const result = await f.request("/reports", {
    method: "POST",
    body: {
      targetType: "PROPERTY",
      targetId: f.propertyA.id,
      reason: "Incorrect price",
      description: "Synthetic test report",
    },
  });
  assert.equal(result.status, 202);
  const report = await f.db.report.findFirstOrThrow({
    where: { targetId: f.propertyA.id },
  });
  assert.equal(
    (
      await f.request(`/admin/reports/${report.id}`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { status: "RESOLVED", reason: "Reviewed evidence" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request(`/admin/reports/${report.id}`, {
        method: "PATCH",
        token: f.adminSession.accessToken,
        body: { status: "RESOLVED", reason: "Reviewed evidence" },
      })
    ).status,
    200,
  );
  assert.equal(
    await f.db.auditEvent.count({ where: { targetId: report.id } }),
    1,
  );
});
