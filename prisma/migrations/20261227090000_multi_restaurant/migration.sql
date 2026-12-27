-- Multi-restaurant. Everything that exists today moves to one default restaurant.
-- Same-restaurant rules are enforced by composite foreign keys, not by app code.
-- Run prisma/preflight/multi_restaurant_checks.sql (section 1) first.

-- 1. Restaurants and members ------------------------------------------------
CREATE TYPE "MemberRole" AS ENUM ('owner', 'manager', 'kitchen', 'waiter');

CREATE TABLE "Restaurant" (
    "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Restaurant_slug_key" ON "Restaurant"("slug");

-- "userId" is the Supabase auth user id (auth.users.id). No FK: Prisma cannot see the auth schema.
CREATE TABLE "Member" (
    "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
    "restaurantId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "role" "MemberRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Member_restaurantId_userId_key" ON "Member"("restaurantId", "userId");
CREATE INDEX "Member_userId_idx" ON "Member"("userId");
ALTER TABLE "Member" ADD CONSTRAINT "Member_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Restaurant" ("id", "name", "slug") VALUES ('default', 'Parosa', 'parosa');

-- 2. restaurantId on every restaurant-owned table (backfill, then NOT NULL) ---
ALTER TABLE "MenuItem" ADD COLUMN "restaurantId" TEXT;
ALTER TABLE "Table" ADD COLUMN "restaurantId" TEXT;
ALTER TABLE "Order" ADD COLUMN "restaurantId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "restaurantId" TEXT;
UPDATE "MenuItem" SET "restaurantId" = 'default';
UPDATE "Table" SET "restaurantId" = 'default';
UPDATE "Order" SET "restaurantId" = 'default';
UPDATE "OrderItem" SET "restaurantId" = 'default';
ALTER TABLE "MenuItem" ALTER COLUMN "restaurantId" SET NOT NULL;
ALTER TABLE "Table" ALTER COLUMN "restaurantId" SET NOT NULL;
ALTER TABLE "Order" ALTER COLUMN "restaurantId" SET NOT NULL;
ALTER TABLE "OrderItem" ALTER COLUMN "restaurantId" SET NOT NULL;

-- 3. Dish name saved on each order item (price was already saved) ------------
ALTER TABLE "OrderItem" ADD COLUMN "name" TEXT;
UPDATE "OrderItem" oi SET "name" = m."name" FROM "MenuItem" m WHERE m."id" = oi."menuItemId";
ALTER TABLE "OrderItem" ALTER COLUMN "name" SET NOT NULL;

-- 4. Keys: table numbers and dish ids are now unique per restaurant ----------
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_menuItemId_fkey";
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_orderId_fkey";
ALTER TABLE "Order" DROP CONSTRAINT "Order_table_fkey";

ALTER TABLE "MenuItem" DROP CONSTRAINT "MenuItem_pkey", ADD CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("restaurantId", "id");
ALTER TABLE "Table" DROP CONSTRAINT "Table_pkey", ADD CONSTRAINT "Table_pkey" PRIMARY KEY ("restaurantId", "id");
-- Table_token_key stays globally unique: the QR code is just the token.
CREATE UNIQUE INDEX "Order_restaurantId_id_key" ON "Order"("restaurantId", "id");

ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Table" ADD CONSTRAINT "Table_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- An order's table must belong to the order's restaurant.
ALTER TABLE "Order" ADD CONSTRAINT "Order_restaurantId_table_fkey" FOREIGN KEY ("restaurantId", "table") REFERENCES "Table"("restaurantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- An order item's order and dish must belong to the item's restaurant.
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_restaurantId_orderId_fkey" FOREIGN KEY ("restaurantId", "orderId") REFERENCES "Order"("restaurantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_restaurantId_menuItemId_fkey" FOREIGN KEY ("restaurantId", "menuItemId") REFERENCES "MenuItem"("restaurantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. Indexes (every query is now "for this restaurant") ----------------------
DROP INDEX "Order_createdAt_idx";
DROP INDEX "Order_status_idx";
DROP INDEX "Order_table_createdAt_idx";
DROP INDEX "OrderItem_orderId_idx";
CREATE INDEX "Order_restaurantId_createdAt_idx" ON "Order"("restaurantId", "createdAt");
CREATE INDEX "Order_restaurantId_status_idx" ON "Order"("restaurantId", "status");
CREATE INDEX "Order_restaurantId_table_createdAt_idx" ON "Order"("restaurantId", "table", "createdAt");
CREATE INDEX "OrderItem_restaurantId_orderId_idx" ON "OrderItem"("restaurantId", "orderId");
CREATE INDEX "OrderItem_restaurantId_menuItemId_idx" ON "OrderItem"("restaurantId", "menuItemId");
CREATE INDEX "MenuItem_restaurantId_category_sortOrder_idx" ON "MenuItem"("restaurantId", "category", "sortOrder");
-- "Table"("restaurantId", ...) is covered by its primary key; Order_ipHash_createdAt_idx is kept.

-- 6. Row level security, same as the other tables (the app reaches the database through Prisma)
ALTER TABLE "Restaurant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Member" ENABLE ROW LEVEL SECURITY;
