BEGIN;
-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('REQUESTED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('UNREAD', 'READ', 'ARCHIVED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'APPOINTMENT_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'APPOINTMENT_CONFIRMED';
ALTER TYPE "NotificationType" ADD VALUE 'APPOINTMENT_CANCELLED';
ALTER TYPE "NotificationType" ADD VALUE 'APPOINTMENT_RESCHEDULED';
ALTER TYPE "NotificationType" ADD VALUE 'APPOINTMENT_COMPLETED';
ALTER TYPE "NotificationType" ADD VALUE 'APPOINTMENT_NO_SHOW';
ALTER TYPE "NotificationType" ADD VALUE 'LISTING_PUBLISHED';
ALTER TYPE "NotificationType" ADD VALUE 'LISTING_SUSPENDED';
ALTER TYPE "NotificationType" ADD VALUE 'DRAFT_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE 'SYSTEM';

-- AlterEnum
ALTER TYPE "PropertyCategory" ADD VALUE 'OFFICE';

-- AlterEnum
ALTER TYPE "PropertyStatus" ADD VALUE 'SUSPENDED';

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'ADMIN';

-- DropIndex
-- Retain the legacy read-state index for compatibility.

-- AlterTable
ALTER TABLE "feature" ADD COLUMN     "property_categories" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "link" TEXT,
ADD COLUMN     "status" "NotificationStatus" NOT NULL DEFAULT 'UNREAD';

-- AlterTable
ALTER TABLE "property" ADD COLUMN     "currency" VARCHAR(3),
ADD COLUMN     "fees_description" TEXT,
ADD COLUMN     "rent_period" TEXT;

-- AlterTable
ALTER TABLE "property_developer" ADD COLUMN     "approval_status" TEXT NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "contact_consent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verified_by" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "disabled_at" TIMESTAMP(3),
ADD COLUMN     "full_name" TEXT,
ADD COLUMN     "session_version" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "appointment" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "property_developer_id" TEXT NOT NULL,
    "client_user_id" TEXT,
    "client_email" TEXT,
    "request_key" TEXT,
    "request_fingerprint" TEXT,
    "management_hash" TEXT,
    "management_expires_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "client_name" TEXT NOT NULL,
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "previous_scheduled_for" TIMESTAMP(3),
    "status" "AppointmentStatus" NOT NULL DEFAULT 'REQUESTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointment_history" (
    "id" TEXT NOT NULL,
    "appointment_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_history_pkey" PRIMARY KEY ("id")
);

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
CREATE UNIQUE INDEX "appointment_request_key_key" ON "appointment"("request_key");

-- CreateIndex
CREATE UNIQUE INDEX "appointment_management_hash_key" ON "appointment"("management_hash");

-- CreateIndex
CREATE INDEX "idx_appointment_developer" ON "appointment"("property_developer_id");

-- CreateIndex
CREATE INDEX "idx_appointment_property" ON "appointment"("property_id");

-- CreateIndex
CREATE INDEX "idx_appointment_client" ON "appointment"("client_user_id");

-- CreateIndex
CREATE INDEX "idx_appointment_status" ON "appointment"("status");

-- CreateIndex
CREATE INDEX "idx_appointment_scheduled" ON "appointment"("scheduled_for");

-- CreateIndex
CREATE INDEX "idx_appointment_history_appointment" ON "appointment_history"("appointment_id");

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
CREATE INDEX "idx_notification_status" ON "notification"("property_developer_id", "status");

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_client_user_id_fkey" FOREIGN KEY ("client_user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_property_developer_id_fkey" FOREIGN KEY ("property_developer_id") REFERENCES "property_developer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_history" ADD CONSTRAINT "appointment_history_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset" ADD CONSTRAINT "password_reset_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Preserve historical read state; no event types or existing content are discarded.
UPDATE "notification" SET "status" = CASE WHEN "is_read" THEN 'READ'::"NotificationStatus" ELSE 'UNREAD'::"NotificationStatus" END;
-- Legacy bcrypt-hashed refresh tokens cannot be looked up by their new SHA-256 digest.
-- Expire them explicitly; users sign in once again after this security upgrade.
UPDATE "refresh_token" SET "revoked_at" = CURRENT_TIMESTAMP WHERE "revoked_at" IS NULL AND "token_hash" LIKE '$2%';
ALTER TABLE "property" ALTER COLUMN "city_id" DROP NOT NULL;
ALTER TABLE "property" DROP CONSTRAINT "property_city_id_fkey";
ALTER TABLE "property" ADD CONSTRAINT "property_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "city"("id") ON DELETE SET NULL ON UPDATE CASCADE;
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
