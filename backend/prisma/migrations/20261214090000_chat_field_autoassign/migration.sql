-- Two-way complaint chat, field visit progress and staff home division.
CREATE TYPE "MessageSender" AS ENUM ('CITIZEN', 'STAFF');
CREATE TYPE "FieldStatus" AS ENUM ('EN_ROUTE', 'ON_SITE', 'FIXED');

ALTER TABLE "admins" ADD COLUMN "home_division" VARCHAR(120);
ALTER TABLE "complaints" ADD COLUMN "field_status" "FieldStatus", ADD COLUMN "field_updated_at" TIMESTAMP(3);

CREATE TABLE "complaint_messages" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "sender" "MessageSender" NOT NULL,
    "admin_id" UUID,
    "body" VARCHAR(1000) NOT NULL,
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "attachment_path" VARCHAR(255),
    "attachment_name" VARCHAR(255),
    "attachment_mime" VARCHAR(100),
    "attachment_size" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "complaint_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "complaint_messages_complaint_id_created_at_idx" ON "complaint_messages"("complaint_id", "created_at");
ALTER TABLE "complaint_messages" ADD CONSTRAINT "complaint_messages_complaint_id_fkey"
  FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "complaint_messages" ADD CONSTRAINT "complaint_messages_admin_id_fkey"
  FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Citizens never write internal notes; staff messages always have an author.
ALTER TABLE "complaint_messages" ADD CONSTRAINT "complaint_messages_sender_chk"
  CHECK (("sender" = 'CITIZEN' AND "internal" = false AND "admin_id" IS NULL) OR ("sender" = 'STAFF'));
