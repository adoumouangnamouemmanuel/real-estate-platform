BEGIN;
ALTER TABLE "user" ADD COLUMN "avatar_public_id" TEXT;
ALTER TABLE "city" ADD COLUMN "country_code" VARCHAR(2);
ALTER TABLE "property" ADD COLUMN "country_code" VARCHAR(2), ADD COLUMN "city_text" VARCHAR(100), ADD COLUMN "district_text" VARCHAR(100), ADD COLUMN "region" VARCHAR(100), ADD COLUMN "details" JSONB;

-- Only known catalogue cities are classified. Unknown historical locations remain unchanged.
UPDATE "city" SET "country_code" = 'GH' WHERE "name" IN ('Accra', 'Kumasi', 'Takoradi', 'Tema', 'Tamale', 'Cape Coast', 'Sunyani', 'Koforidua', 'Ho');
UPDATE "city" SET "country_code" = 'BF' WHERE "name" IN ('Ouagadougou', 'Bobo-Dioulasso', 'Koudougou', 'Banfora', 'Ouahigouya', 'Kaya', 'Tenkodogo', 'Fada N’Gourma', 'Dédougou', 'Gaoua', 'Ziniaré');
UPDATE "property" p SET "country_code" = c."country_code" FROM "city" c WHERE p."city_id" = c."id" AND c."country_code" IS NOT NULL;
COMMIT;
