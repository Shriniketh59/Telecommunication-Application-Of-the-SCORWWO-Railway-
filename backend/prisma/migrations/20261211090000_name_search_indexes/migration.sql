-- Name search (office / department / location / division / section) uses ILIKE '%text%'.
-- Trigram GIN indexes keep those searches fast as the directory grows.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "landlines_office_name_trgm_idx" ON "landlines" USING GIN ("office_name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "landlines_department_trgm_idx" ON "landlines" USING GIN ("department" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "landlines_location_trgm_idx" ON "landlines" USING GIN ("location" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "landlines_railway_division_trgm_idx" ON "landlines" USING GIN ("railway_division" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "landlines_section_trgm_idx" ON "landlines" USING GIN ("section" gin_trgm_ops);
