-- CreateEnum
CREATE TYPE "NoticeCategory" AS ENUM ('NOTICE', 'NEWS', 'CIRCULAR', 'EVENT');

-- CreateEnum
CREATE TYPE "NoticeStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- AlterEnum
ALTER TYPE "AdminRole" ADD VALUE 'STAFF';

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totp_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totp_secret" VARCHAR(255);

-- AlterTable
ALTER TABLE "complaints" ADD COLUMN     "assigned_at" TIMESTAMP(3),
ADD COLUMN     "assigned_to" UUID,
ADD COLUMN     "due_at" TIMESTAMP(3),
ADD COLUMN     "escalated_at" TIMESTAMP(3),
ADD COLUMN     "resolved_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "landlines" ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "complaint_feedback" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" VARCHAR(1000),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notices" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" VARCHAR(5000) NOT NULL,
    "category" "NoticeCategory" NOT NULL DEFAULT 'NOTICE',
    "link_url" VARCHAR(500),
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "show_in_ticker" BOOLEAN NOT NULL DEFAULT true,
    "status" "NoticeStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "complaint_feedback_complaint_id_key" ON "complaint_feedback"("complaint_id");

-- CreateIndex
CREATE INDEX "notices_status_published_at_idx" ON "notices"("status", "published_at");

-- CreateIndex
CREATE INDEX "complaints_assigned_to_idx" ON "complaints"("assigned_to");

-- CreateIndex
CREATE INDEX "complaints_due_at_idx" ON "complaints"("due_at");

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_feedback" ADD CONSTRAINT "complaint_feedback_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notices" ADD CONSTRAINT "notices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Validation rules
ALTER TABLE "complaint_feedback" ADD CONSTRAINT "complaint_feedback_rating_chk" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "landlines" ADD CONSTRAINT "landlines_latitude_chk" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90);
ALTER TABLE "landlines" ADD CONSTRAINT "landlines_longitude_chk" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180);
