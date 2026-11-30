import assert from "node:assert/strict";
import { test } from "node:test";
import { validateTestDatabaseUrl } from "./support/database.js";

test("test targeting rejects missing, production, remote, and connection-override URLs", () => {
  for (const value of [
    undefined,
    "not-a-url",
    "postgresql://localhost/lumavok",
    "postgresql://db.example.com/lumavok_test",
    "https://localhost/lumavok_test",
    "postgresql://localhost/lumavok_test?host=production",
    "postgresql://localhost/lumavok_test?options=unsafe",
    "postgresql://localhost/lumavok_test#fragment",
  ])
    assert.throws(() => validateTestDatabaseUrl(value));
});

test("only explicitly named local test databases are accepted", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    const target = validateTestDatabaseUrl(
      `postgresql://test:test@${host}:5432/lumavok_test?schema=public`,
    );
    assert.equal(target.pathname, "/lumavok_test");
  }
});
