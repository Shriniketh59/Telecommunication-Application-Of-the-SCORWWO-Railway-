-- Search performance indexes used by the Python search service, plus DB-level validation.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Partial-number ("contains") search: LIKE '%123%' uses this trigram GIN index.
CREATE INDEX IF NOT EXISTS "landlines_landline_number_trgm_idx"
  ON "landlines" USING GIN ("landline_number" gin_trgm_ops);

-- Prefix search / suggestions: LIKE '0442%' uses this btree index.
CREATE INDEX IF NOT EXISTS "landlines_landline_number_prefix_idx"
  ON "landlines" ("landline_number" text_pattern_ops)
  WHERE "is_public" = TRUE;

-- Validation rules enforced by the database itself.
ALTER TABLE "landlines"
  ADD CONSTRAINT "landlines_landline_number_digits_chk" CHECK ("landline_number" ~ '^[0-9]{6,15}$');

ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_number_format_chk" CHECK ("complaint_number" ~ '^RLY-CMP-[0-9]{4}-[0-9]{4,}$'),
  ADD CONSTRAINT "complaints_description_len_chk" CHECK (char_length("description") BETWEEN 10 AND 2000),
  ADD CONSTRAINT "complaints_mobile_last4_chk" CHECK ("mobile_last4" ~ '^[0-9]{4}$'),
  ADD CONSTRAINT "complaints_rejection_reason_chk" CHECK ("status" <> 'REJECTED' OR "rejection_reason" IS NOT NULL);

ALTER TABLE "otp_verifications"
  ADD CONSTRAINT "otp_attempts_nonneg_chk" CHECK ("attempts" >= 0);

ALTER TABLE "complaint_sequences"
  ADD CONSTRAINT "complaint_sequences_year_chk" CHECK ("year" BETWEEN 2000 AND 2999);
