import dotenv from "dotenv";
dotenv.config();
import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import {
  deliverPendingMail,
  mailTransport,
} from "./modules/mail/mail.service.js";
import { cleanupUnattachedUploads } from "./modules/uploads/upload.service.js";
async function main() {
  const env = getEnv();
  await prisma.$connect();
  if (env.NODE_ENV === "production" && env.MAIL_ENABLED === "true")
    await mailTransport().verify();
  const server = createApp().listen(env.PORT, "0.0.0.0", () =>
    console.log(JSON.stringify({ event: "api_started", port: env.PORT })),
  );
  const timer = setInterval(
    () =>
      void deliverPendingMail().catch(() =>
        console.error(JSON.stringify({ event: "mail_worker_failed" })),
      ),
    10000,
  );
  const cleanup = setInterval(
    () =>
      void cleanupUnattachedUploads().catch(() =>
        console.error(JSON.stringify({ event: "upload_cleanup_failed" })),
      ),
    3600000,
  );
  async function stop() {
    clearInterval(timer);
    clearInterval(cleanup);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 15000).unref();
  }
  process.on("SIGTERM", () => void stop());
  process.on("SIGINT", () => void stop());
}
main().catch(() => {
  console.error(JSON.stringify({ event: "startup_failed" }));
  process.exit(1);
});
