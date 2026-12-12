-- Saved replies for complaint remarks.
CREATE TABLE "reply_templates" (
    "id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reply_templates_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "reply_templates" ADD CONSTRAINT "reply_templates_created_by_fkey"
  FOREIGN KEY ("created_by") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A few useful starting replies.
INSERT INTO "reply_templates" ("id", "title", "body", "updated_at") VALUES
  (gen_random_uuid(), 'Lineman assigned', 'A lineman has been assigned and will visit the office shortly.', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Cable fault repaired', 'The cable fault has been repaired and the line has been tested and is working.', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Exchange-side fault', 'The fault was at the exchange. It has been corrected and the line is working.', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Instrument replaced', 'The telephone instrument was faulty and has been replaced.', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Part of known outage', 'This line is part of a known outage. Service will return once the main fault is repaired.', CURRENT_TIMESTAMP);
