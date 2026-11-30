-- Alternate forward path for the inspected August Supabase schema. Not a fresh migration.
-- Original migration rows/checksums are retained. Apply only after a verified backup and schema preflight.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SELECT pg_advisory_xact_lock(73020261130);
-- AlterEnum
ALTER TYPE "PropertyCategory" ADD VALUE 'OFFICE';

-- DropForeignKey
ALTER TABLE "property" DROP CONSTRAINT "property_city_id_fkey";

-- DropForeignKey
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_client_user_id_fkey";

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "disabled_at" TIMESTAMP(3),
ADD COLUMN     "session_version" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "property_developer" ADD COLUMN     "approval_status" TEXT NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "contact_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verified_by" TEXT;

-- AlterTable
ALTER TABLE "property" ADD COLUMN     "currency" VARCHAR(3),
ADD COLUMN     "fees_description" TEXT,
ADD COLUMN     "rent_period" TEXT,
ALTER COLUMN "city_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "feature" ADD COLUMN     "property_categories" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "is_read" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "client_email" TEXT,
ADD COLUMN     "management_expires_at" TIMESTAMP(3),
ADD COLUMN     "management_hash" TEXT,
ADD COLUMN     "request_fingerprint" TEXT,
ADD COLUMN     "request_key" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "client_user_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "password_reset" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),

    CONSTRAINT "password_reset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "upload" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "upload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mail_outbox" (
    "id" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "available_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delivered_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mail_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_event" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_limit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_limit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_token_hash_key" ON "password_reset"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_user_id_idx" ON "password_reset"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "upload_storage_key_key" ON "upload"("storage_key");

-- CreateIndex
CREATE INDEX "upload_owner_id_idx" ON "upload"("owner_id");

-- CreateIndex
CREATE INDEX "mail_outbox_delivered_at_available_at_idx" ON "mail_outbox"("delivered_at", "available_at");

-- CreateIndex
CREATE INDEX "audit_event_target_id_created_at_idx" ON "audit_event"("target_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_notification_read" ON "notification"("property_developer_id", "is_read");

-- CreateIndex
CREATE UNIQUE INDEX "appointment_request_key_key" ON "appointment"("request_key");

-- CreateIndex
CREATE UNIQUE INDEX "appointment_management_hash_key" ON "appointment"("management_hash");

-- AddForeignKey
ALTER TABLE "property" ADD CONSTRAINT "property_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_client_user_id_fkey" FOREIGN KEY ("client_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset" ADD CONSTRAINT "password_reset_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The live August schema uses status as the authoritative read state.
UPDATE notification SET is_read = status <> 'UNREAD';
UPDATE refresh_token SET revoked_at=CURRENT_TIMESTAMP WHERE revoked_at IS NULL AND token_hash LIKE '$2%';
ALTER TABLE "property_developer" ADD CONSTRAINT "developer_approval_status_check" CHECK ("approval_status" IN ('PENDING','APPROVED','SUSPENDED'));
ALTER TABLE "property" ADD CONSTRAINT "property_price_nonnegative" CHECK ("price" >= 0);
ALTER TABLE "property" ADD CONSTRAINT "property_currency_format" CHECK ("currency" IS NULL OR "currency" ~ '^[A-Z]{3}$');
ALTER TABLE "property" ADD CONSTRAINT "property_rent_period_check" CHECK ("rent_period" IS NULL OR "rent_period" IN ('DAY','WEEK','MONTH','YEAR'));

CREATE FUNCTION synchronize_notification_read_state() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_read THEN NEW.status := 'READ';
    ELSIF NEW.status <> 'UNREAD' THEN NEW.is_read := true; END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN NEW.is_read := NEW.status <> 'UNREAD';
  ELSIF NEW.is_read IS DISTINCT FROM OLD.is_read THEN
    IF NEW.is_read THEN NEW.status := 'READ'; ELSE NEW.status := 'UNREAD'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notification_read_state BEFORE INSERT OR UPDATE ON notification FOR EACH ROW EXECUTE FUNCTION synchronize_notification_read_state();

COMMIT;
