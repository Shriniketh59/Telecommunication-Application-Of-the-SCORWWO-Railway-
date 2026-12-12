-- Known outages (cable cuts, exchange faults) affecting many lines at once.
CREATE TYPE "OutageStatus" AS ENUM ('ACTIVE', 'RESOLVED');

CREATE TABLE "outages" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "details" VARCHAR(2000),
    "railway_division" VARCHAR(120),
    "number_prefixes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "OutageStatus" NOT NULL DEFAULT 'ACTIVE',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expected_restore_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "outages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "outages_status_started_at_idx" ON "outages"("status", "started_at");

ALTER TABLE "outages" ADD CONSTRAINT "outages_created_by_fkey"
  FOREIGN KEY ("created_by") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Prefixes are digits only; a resolved outage must have a resolved time.
ALTER TABLE "outages" ADD CONSTRAINT "outages_prefixes_digits_chk"
  CHECK (array_to_string("number_prefixes", '') ~ '^[0-9]*$');
ALTER TABLE "outages" ADD CONSTRAINT "outages_resolved_chk"
  CHECK ("status" <> 'RESOLVED' OR "resolved_at" IS NOT NULL);
