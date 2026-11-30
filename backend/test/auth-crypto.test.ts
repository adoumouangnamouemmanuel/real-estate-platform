import assert from "node:assert/strict";
import { test } from "node:test";
import bcrypt from "bcryptjs";
import { hashPassword, comparePassword, tokenHash } from "../src/utils/auth.js";
test("password hashing uses a fresh salt and verifies the entire UTF-8 password", async () => {
  const password = "é".repeat(60);
  const a = await hashPassword(password),
    b = await hashPassword(password);
  assert.notEqual(a, b);
  assert(await comparePassword(password, a));
  assert.equal(await comparePassword(password.slice(0, -1) + "x", a), false);
  assert.equal(await comparePassword("wrong", a), false);
});
test("legacy bcrypt passwords remain usable without rewriting stored credentials", async () => {
  const hash = await bcrypt.hash("Legacy-password-123!", 4);
  assert(await comparePassword("Legacy-password-123!", hash));
  assert.equal(await comparePassword("wrong", hash), false);
});
test("malformed password digests are rejected and capability tokens are hashed deterministically", async () => {
  for (const value of ["", "scrypt$missing", "unknown$salt$digest"])
    assert.equal(await comparePassword("password", value), false);
  assert.match(tokenHash("synthetic-token"), /^[a-f0-9]{64}$/);
  assert.equal(tokenHash("synthetic-token"), tokenHash("synthetic-token"));
  assert.notEqual(tokenHash("other"), tokenHash("synthetic-token"));
});
