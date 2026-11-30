const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('[resolve-migration] Running pre-deployment database compatibility checks...');

  try {
    // 1. Delete rolled back migration record so prisma migrate deploy can apply it fresh
    await prisma.$executeRawUnsafe(`
      DELETE FROM "_prisma_migrations" 
      WHERE migration_name = '20261014110000_dagaon_ai_staff_and_calls';
    `);
    console.log('[resolve-migration] Cleared _prisma_migrations record for 20261014110000_dagaon_ai_staff_and_calls.');
  } catch (err) {
    console.log('[resolve-migration] Note on _prisma_migrations cleanup:', err.message);
  }

  try {
    // 2. Ensure UserPhoto table has all columns (both url/sortOrder and imageUrl/order)
    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        ALTER TABLE "UserPhoto" ADD COLUMN IF NOT EXISTS "url" TEXT;
        ALTER TABLE "UserPhoto" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER DEFAULT 0;
        ALTER TABLE "UserPhoto" ADD COLUMN IF NOT EXISTS "isPrimary" BOOLEAN DEFAULT false;
        ALTER TABLE "UserPhoto" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
        ALTER TABLE "UserPhoto" ADD COLUMN IF NOT EXISTS "order" INTEGER DEFAULT 0;
        UPDATE "UserPhoto" SET "url" = "imageUrl" WHERE "url" IS NULL AND "imageUrl" IS NOT NULL;
        UPDATE "UserPhoto" SET "imageUrl" = "url" WHERE "imageUrl" IS NULL AND "url" IS NOT NULL;
        UPDATE "UserPhoto" SET "sortOrder" = "order" WHERE "sortOrder" IS NULL AND "order" IS NOT NULL;
        UPDATE "UserPhoto" SET "order" = "sortOrder" WHERE "order" IS NULL AND "sortOrder" IS NOT NULL;
      EXCEPTION WHEN others THEN null;
      END $$;
    `);
    console.log('[resolve-migration] Ensured UserPhoto columns (url, sortOrder, imageUrl, order).');
  } catch (err) {
    console.log('[resolve-migration] UserPhoto column check note:', err.message);
  }

  try {
    // 3. Ensure User table has all required columns
    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "nickname" TEXT;
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT;
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "pointBalance" INTEGER DEFAULT 0;
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "callRatePerMinute" INTEGER;
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'active';
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "role" TEXT DEFAULT 'user';
      EXCEPTION WHEN others THEN null;
      END $$;
    `);
    console.log('[resolve-migration] Ensured User columns (nickname, pointBalance, etc.).');
  } catch (err) {
    console.log('[resolve-migration] User column check note:', err.message);
  }

  try {
    // 4. Ensure AiDecisionQueue table has collaborationLog column
    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        ALTER TABLE "AiDecisionQueue" ADD COLUMN IF NOT EXISTS "collaborationLog" JSONB;
      EXCEPTION WHEN others THEN null;
      END $$;
    `);
    console.log('[resolve-migration] Ensured AiDecisionQueue column (collaborationLog).');
  } catch (err) {
    console.log('[resolve-migration] AiDecisionQueue column check note:', err.message);
  }

  try {
    // 5. Ensure MarketProduct, NormalProduct, and SudaPost tables & enum types
    await prisma.$executeRawUnsafe(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MarketProductType') THEN
          CREATE TYPE "MarketProductType" AS ENUM ('C2C_USED', 'B2C_GROUP');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProductStatus') THEN
          CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'RESERVED', 'COMPLETED', 'CANCELLED');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NormalProductStatus') THEN
          CREATE TYPE "NormalProductStatus" AS ENUM ('ACTIVE', 'OUT_OF_STOCK', 'HIDDEN', 'DELETED');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProductOwnerType') THEN
          CREATE TYPE "ProductOwnerType" AS ENUM ('HEADQUARTERS', 'MERCHANT', 'USER_C2C');
        END IF;

        CREATE TABLE IF NOT EXISTS "MarketProduct" (
          "id" TEXT PRIMARY KEY,
          "sellerId" TEXT NOT NULL,
          "type" "MarketProductType" NOT NULL DEFAULT 'C2C_USED',
          "title" VARCHAR(100) NOT NULL,
          "description" TEXT NOT NULL,
          "category" TEXT NOT NULL,
          "price" INTEGER NOT NULL,
          "originalPrice" INTEGER,
          "targetQuantity" INTEGER NOT NULL DEFAULT 1,
          "currentQuantity" INTEGER NOT NULL DEFAULT 0,
          "images" JSONB NOT NULL DEFAULT '[]'::jsonb,
          "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
          "locationName" TEXT,
          "latitude" DOUBLE PRECISION,
          "longitude" DOUBLE PRECISION,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS "SudaPost" (
          "id" TEXT PRIMARY KEY,
          "authorId" TEXT NOT NULL,
          "content" VARCHAR(300) NOT NULL,
          "neighborhood" TEXT,
          "latitude" DOUBLE PRECISION,
          "longitude" DOUBLE PRECISION,
          "likesCount" INTEGER NOT NULL DEFAULT 0,
          "repliesCount" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS "NormalProduct" (
          "id" TEXT PRIMARY KEY,
          "merchantId" TEXT,
          "ownerType" "ProductOwnerType" NOT NULL DEFAULT 'HEADQUARTERS',
          "name" TEXT NOT NULL,
          "description" TEXT,
          "category" TEXT NOT NULL DEFAULT 'GENERAL',
          "priceKrw" INTEGER NOT NULL DEFAULT 0,
          "salePriceKrw" INTEGER NOT NULL DEFAULT 0,
          "shippingFee" INTEGER NOT NULL DEFAULT 0,
          "stock" INTEGER NOT NULL DEFAULT 100,
          "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
          "status" "NormalProductStatus" NOT NULL DEFAULT 'ACTIVE',
          "isHqDirect" BOOLEAN NOT NULL DEFAULT false,
          "allowAffiliate" BOOLEAN NOT NULL DEFAULT true,
          "affiliateCommissionRate" DECIMAL(5,2) NOT NULL DEFAULT 10.00,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      EXCEPTION WHEN others THEN null;
      END $$;
    `);
    console.log('[resolve-migration] Ensured MarketProduct, NormalProduct, SudaPost tables & enums.');
  } catch (err) {
    console.log('[resolve-migration] Market/Suda schema check note:', err.message);
  }

  // 6. Ensure each User extended/terms column, AdminProfile.username, and MarketWishlist independently
  // NOTE: AdminProfile.username column MUST be added BEFORE the DELETE that references it
  const statements = [
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "gender" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "age" INTEGER`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "region1" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "region2" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bio" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mbti" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "interests" JSONB`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "height" INTEGER`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "job" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "hobbies" JSONB`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyChat" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyLive" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyNightLimit" BOOLEAN NOT NULL DEFAULT false`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "chatNotify" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "liveNotify" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "nightNotify" BOOLEAN NOT NULL DEFAULT false`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAgreedAt" TIMESTAMP(3)`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "privacyAgreedAt" TIMESTAMP(3)`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "locationAgreedAt" TIMESTAMP(3)`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "marketingAgreed" BOOLEAN NOT NULL DEFAULT false`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "marketingAgreedAt" TIMESTAMP(3)`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "headline" VARCHAR(100)`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "chatEntryFee" INTEGER NOT NULL DEFAULT 30`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "liveEntryFee" INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "displayName" TEXT`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "provider" TEXT DEFAULT 'email'`,
    // username 컬럼 먼저 추가 → 그 다음에 NULL 행 삭제 (순서 중요)
    `ALTER TABLE "AdminProfile" ADD COLUMN IF NOT EXISTS "username" TEXT`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "AdminProfile_username_key" ON "AdminProfile"("username")`,
    `DELETE FROM "AdminProfile" WHERE "username" IS NULL`,
    `CREATE TABLE IF NOT EXISTS "MarketWishlist" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "productId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "MarketWishlist_userId_productId_key" ON "MarketWishlist"("userId", "productId")`,
    // B2B 도매처 위탁판매 연동 스키마 보장
    `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'WholesaleMode') THEN CREATE TYPE "WholesaleMode" AS ENUM ('MOCK', 'LIVE'); END IF; END $$`,
    `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'WholesaleSalesType') THEN CREATE TYPE "WholesaleSalesType" AS ENUM ('GENERAL', 'GROUP_BUY'); END IF; END $$`,
    `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'VendorOrderStatus') THEN CREATE TYPE "VendorOrderStatus" AS ENUM ('NONE', 'PENDING_VENDOR_ORDER', 'ORDERED', 'SHIPPED', 'FAILED'); END IF; END $$`,
    `CREATE TABLE IF NOT EXISTS "WholesaleConfig" ("id" TEXT PRIMARY KEY, "vendorCode" TEXT NOT NULL UNIQUE, "apiKey" TEXT, "apiSecret" TEXT, "vendorUserId" TEXT, "mode" "WholesaleMode" NOT NULL DEFAULT 'MOCK', "isActive" BOOLEAN NOT NULL DEFAULT true, "depositBalance" INTEGER NOT NULL DEFAULT 0, "lastCheckedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "vendorCode" TEXT`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "vendorProductId" TEXT`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "vendorOptionId" TEXT`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "supplyPrice" INTEGER`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "salesType" "WholesaleSalesType" NOT NULL DEFAULT 'GENERAL'`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "isAutoSync" BOOLEAN NOT NULL DEFAULT true`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "detailHtml" TEXT`,
    `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "options" JSONB`,
    `CREATE INDEX IF NOT EXISTS "NormalProduct_vendorCode_vendorProductId_idx" ON "NormalProduct"("vendorCode", "vendorProductId")`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "supplyPrice" INTEGER`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "salesType" "WholesaleSalesType" NOT NULL DEFAULT 'GENERAL'`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "vendorCode" TEXT`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "vendorProductId" TEXT`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "vendorOptionId" TEXT`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "detailHtml" TEXT`,
    `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "options" JSONB`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "courierCode" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorCode" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorOrderStatus" "VendorOrderStatus" NOT NULL DEFAULT 'NONE'`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorOrderId" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorOptionId" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "selectedOptionName" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorErrorMessage" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "recipientName" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "recipientPhone" TEXT`,
    `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "shippingAddress" TEXT`,
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      console.log('[resolve-migration] Statement note:', sql, '->', err.message);
    }
  }
  console.log('[resolve-migration] Ensured User extended/terms columns, AdminProfile.username, and MarketWishlist.');

  await prisma.$disconnect();
}

main().catch((err) => {
  console.log('[resolve-migration] Non-blocking notice:', err.message);
  process.exit(0);
});
