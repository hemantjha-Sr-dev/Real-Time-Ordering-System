-- Read-only. Every query should return 0 rows. Run on the real database.

-- ===== 1. BEFORE the migration: rows that would make it fail or be wrong =====

-- Order items whose dish no longer exists (the name backfill would leave NULL and fail NOT NULL)
SELECT oi."id", oi."orderId", oi."menuItemId" FROM "OrderItem" oi
LEFT JOIN "MenuItem" m ON m."id" = oi."menuItemId" WHERE m."id" IS NULL;

-- Order items whose order is missing
SELECT oi."id", oi."orderId" FROM "OrderItem" oi
LEFT JOIN "Order" o ON o."id" = oi."orderId" WHERE o."id" IS NULL;

-- Orders pointing at a table that does not exist
SELECT o."id", o."table" FROM "Order" o
LEFT JOIN "Table" t ON t."id" = o."table" WHERE t."id" IS NULL;

-- Duplicate table tokens (the token must stay globally unique)
SELECT "token", count(*) FROM "Table" GROUP BY "token" HAVING count(*) > 1;

-- Bad values that the app would also trip over
SELECT "id", "qty", "price" FROM "OrderItem" WHERE "qty" < 1 OR "price" < 0;
SELECT "id", "name" FROM "MenuItem" WHERE "name" IS NULL OR btrim("name") = '';
SELECT "id" FROM "Order" WHERE NOT EXISTS (SELECT 1 FROM "OrderItem" oi WHERE oi."orderId" = "Order"."id");

-- ===== 2. AFTER the migration: cross-restaurant leaks (the constraints should make these impossible) =====

SELECT o."id" FROM "Order" o JOIN "Table" t ON t."id" = o."table" AND t."restaurantId" <> o."restaurantId";
SELECT oi."id" FROM "OrderItem" oi JOIN "Order" o ON o."id" = oi."orderId" WHERE o."restaurantId" <> oi."restaurantId";
SELECT "id" FROM "OrderItem" WHERE "name" IS NULL OR btrim("name") = '';
-- Members with no owner: every restaurant needs at least one
SELECT r."id", r."name" FROM "Restaurant" r
WHERE NOT EXISTS (SELECT 1 FROM "Member" m WHERE m."restaurantId" = r."id" AND m."role" = 'owner');
