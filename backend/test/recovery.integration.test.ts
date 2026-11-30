import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { createApiFixture, envelope } from "./support/api-fixture.js";
function run(command: string, args: string[], input?: string) {
  const result = spawnSync(command, args, {
    input,
    encoding: "utf8",
    timeout: 120000,
    env: { ...process.env, MSYS_NO_PATHCONV: "1", MSYS2_ARG_CONV_EXCL: "*" },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}
test(
  "database dump and media archive restore with exact row-count and checksum verification",
  { timeout: 180000 },
  async () => {
    const container = process.env.TEST_PG_CONTAINER;
    assert(
      container && /^[a-zA-Z0-9_-]+$/.test(container),
      "Set TEST_PG_CONTAINER to the disposable PostgreSQL container name or CI service id.",
    );
    const fixture = await createApiFixture(),
      directory = await mkdtemp(path.join(tmpdir(), "lumavok-restore-test-"));
    try {
      const dbUrl = new URL(process.env.DATABASE_URL!),
        schema = dbUrl.searchParams.get("schema");
      assert(schema && /^lumavok_test_[a-f0-9]+$/.test(schema));
      const image = await sharp({
        create: { width: 8, height: 8, channels: 3, background: "white" },
      })
        .png()
        .toBuffer();
      const form = new FormData();
      form.append(
        "file",
        new Blob([new Uint8Array(image)], { type: "image/png" }),
        "fixture.png",
      );
      const uploaded = await fixture.request("/uploads/file", {
        method: "POST",
        token: fixture.sessionA.accessToken,
        form,
      });
      assert.equal(uploaded.status, 201);
      const key = envelope(z.object({ publicId: z.string() })).parse(
        uploaded.body,
      ).data.publicId;
      const dump = spawnSync(
        "docker",
        [
          "exec",
          container,
          "pg_dump",
          "-U",
          "lumavok_test",
          "-d",
          "lumavok_test",
          "-Fc",
          "--schema",
          schema,
        ],
        { timeout: 120000, maxBuffer: 16 * 1024 * 1024 },
      );
      assert.equal(dump.status, 0, dump.stderr?.toString());
      const prefix = path.join(directory, "backup"),
        archive = prefix + ".media.tar.gz";
      await writeFile(prefix + ".dump", dump.stdout);
      const counts = run(
        "docker",
        [
          "exec",
          "-i",
          container,
          "psql",
          "-qAt",
          "-F",
          "|",
          "-v",
          "ON_ERROR_STOP=1",
          "-U",
          "lumavok_test",
          "-d",
          "lumavok_test",
        ],
        `SELECT format('SELECT %L,count(*) FROM %I.%I',schemaname||'.'||tablename,schemaname,tablename) FROM pg_tables WHERE schemaname='${schema}' ORDER BY schemaname,tablename \\gexec\n`,
      );
      await writeFile(prefix + ".counts", counts.replace(/\r\n/g, "\n"));
      const uploads = process.env.UPLOAD_DIR!;
      run("tar", ["-czf", archive, "-C", uploads, "."]);
      const digest = createHash("sha256")
        .update(await readFile(path.join(uploads, key)))
        .digest("hex");
      await writeFile(prefix + ".media.sha256", `${digest}  ./${key}\n`);
      const script = fileURLToPath(
        new URL(
          "../../infrastructure/scripts/restore-test.sh",
          import.meta.url,
        ),
      );
      const shell =
        process.platform === "win32"
          ? "C:/Program Files/Git/bin/bash.exe"
          : "sh";
      const output = run(shell, [
        script.replaceAll("\\", "/"),
        (prefix + ".dump").replaceAll("\\", "/"),
        archive.replaceAll("\\", "/"),
      ]);
      assert(output.includes("all table row counts and media checksums match"));
    } finally {
      await fixture.dispose();
      const resolved = path.resolve(directory);
      assert(
        resolved.startsWith(
          path.resolve(tmpdir()) + path.sep + "lumavok-restore-test-",
        ),
      );
      await rm(resolved, { recursive: true, force: true });
    }
  },
);
