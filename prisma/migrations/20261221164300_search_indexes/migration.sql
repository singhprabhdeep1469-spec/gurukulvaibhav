-- Trigram indexes for fast fuzzy/ILIKE search over courses and Sanskrit texts.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Course_searchText_trgm_idx" ON "Course" USING GIN ("searchText" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "SanskritText_searchText_trgm_idx" ON "SanskritText" USING GIN ("searchText" gin_trgm_ops);
-- Data integrity checks that Prisma cannot express.
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "Course" ADD CONSTRAINT "Course_price_nonneg" CHECK ("price" >= 0);
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_value_positive" CHECK ("value" > 0);
