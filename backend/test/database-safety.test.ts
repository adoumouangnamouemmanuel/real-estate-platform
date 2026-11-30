import assert from "node:assert/strict";
import { test } from "node:test";
import { validateTestDatabaseUrl } from "./support/database.js";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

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
test("loading the harness replaces inherited production targets with a non-existent local sentinel", () => {
  const cli = fileURLToPath(
    new URL("../node_modules/tsx/dist/cli.mjs", import.meta.url),
  );
  const helper = fileURLToPath(
    new URL("./support/database.ts", import.meta.url),
  ).replaceAll("\\", "/");
  const result = spawnSync(
    process.execPath,
    [
      cli,
      "--eval",
      `import '${helper}'; console.log(JSON.stringify({runtime:process.env.DATABASE_URL,direct:process.env.DIRECT_URL}))`,
    ],
    {
      encoding: "utf8",
      timeout: 15000,
      env: {
        ...process.env,
        TEST_DATABASE_URL: "postgresql://test:test@127.0.0.1:5432/lumavok_test",
        DATABASE_URL:
          "postgresql://unused:unused@production.example.test/postgres",
        DIRECT_URL:
          "postgresql://unused:unused@production.example.test/postgres",
      },
    },
  );
  assert.equal(result.status, 0);
  const targets = JSON.parse(result.stdout) as {
    runtime: string;
    direct: string;
  };
  for (const value of [targets.runtime, targets.direct]) {
    const url = new URL(value);
    assert.equal(url.hostname, "127.0.0.1");
    assert.match(
      url.searchParams.get("schema")!,
      /^lumavok_uninitialized_\d+$/,
    );
  }
});
