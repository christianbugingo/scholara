-- CreateEnum
CREATE TYPE "ProviderType" AS ENUM ('UNIVERSITY', 'GOVERNMENT', 'FOUNDATION', 'ORGANIZATION', 'OTHER');

-- CreateEnum
CREATE TYPE "Region" AS ENUM ('AFRICA', 'EUROPE', 'ASIA', 'NORTH_AMERICA', 'SOUTH_AMERICA', 'OCEANIA', 'GLOBAL');

-- CreateEnum
CREATE TYPE "DegreeLevel" AS ENUM ('BACHELOR', 'MASTER', 'PHD', 'POSTDOC', 'INTERNSHIP');

-- CreateEnum
CREATE TYPE "FundingType" AS ENUM ('FULL', 'PARTIAL', 'TUITION_ONLY', 'STIPEND_ONLY');

-- CreateEnum
CREATE TYPE "EnglishRequirement" AS ENUM ('REQUIRED', 'WAIVED', 'ALTERNATIVE_ACCEPTED', 'NOT_SPECIFIED');

-- CreateEnum
CREATE TYPE "ScholarshipStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ScholarshipSource" AS ENUM ('MANUAL', 'AI_MAGIC_PASTE', 'AI_PIPELINE');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('ADMIN', 'EDITOR');

-- CreateEnum
CREATE TYPE "IngestionType" AS ENUM ('RSS', 'SCRAPER');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('VIEW', 'OUTBOUND_CLICK', 'BOOKMARK');

-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('SOP_SAMPLE', 'CV_TEMPLATE', 'EMAIL_TEMPLATE');

-- CreateTable
CREATE TABLE "Scholarship" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "providerName" TEXT NOT NULL,
    "providerType" "ProviderType" NOT NULL,
    "hostCountry" CHAR(2) NOT NULL,
    "hostRegion" "Region" NOT NULL,
    "degreeLevels" "DegreeLevel"[],
    "fieldsOfStudy" TEXT[],
    "fundingType" "FundingType" NOT NULL,
    "summary" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "coveredItems" JSONB NOT NULL DEFAULT '[]',
    "outOfPocketItems" JSONB NOT NULL DEFAULT '[]',
    "englishRequirement" "EnglishRequirement" NOT NULL DEFAULT 'NOT_SPECIFIED',
    "englishNotes" TEXT,
    "minGpa" DOUBLE PRECISION,
    "gpaScale" DOUBLE PRECISION,
    "maxAge" INTEGER,
    "minWorkExperienceYears" DOUBLE PRECISION,
    "openToAfricanStudents" BOOLEAN NOT NULL DEFAULT false,
    "eligibleRegions" "Region"[],
    "eligibleCountries" TEXT[],
    "excludedCountries" TEXT[],
    "deadline" DATE,
    "isRolling" BOOLEAN NOT NULL DEFAULT false,
    "officialUrl" TEXT NOT NULL,
    "linkVerifiedAt" TIMESTAMP(3),
    "linkCheckFailedAt" TIMESTAMP(3),
    "requiredDocuments" JSONB NOT NULL DEFAULT '[]',
    "bannerImageUrl" TEXT,
    "tags" TEXT[],
    "status" "ScholarshipStatus" NOT NULL DEFAULT 'DRAFT',
    "source" "ScholarshipSource" NOT NULL DEFAULT 'MANUAL',
    "sourceUrl" TEXT,
    "aiConfidence" DOUBLE PRECISION,
    "dedupeKey" TEXT NOT NULL,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scholarship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "googleId" TEXT,
    "name" TEXT,
    "emailVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bookmark" (
    "userId" TEXT NOT NULL,
    "scholarshipId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bookmark_pkey" PRIMARY KEY ("userId","scholarshipId")
);

-- CreateTable
CREATE TABLE "ChecklistProgress" (
    "userId" TEXT NOT NULL,
    "scholarshipId" TEXT NOT NULL,
    "completedKeys" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChecklistProgress_pkey" PRIMARY KEY ("userId","scholarshipId")
);

-- CreateTable
CREATE TABLE "DeadlineAlertLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scholarshipId" TEXT NOT NULL,
    "daysBefore" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeadlineAlertLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestionSource" (
    "id" TEXT NOT NULL,
    "type" "IngestionType" NOT NULL,
    "url" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),

    CONSTRAINT "IngestionSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestionRun" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "fetched" INTEGER NOT NULL DEFAULT 0,
    "extracted" INTEGER NOT NULL DEFAULT 0,
    "duplicates" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "errors" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "IngestionRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ScholarshipEvent" (
    "id" TEXT NOT NULL,
    "scholarshipId" TEXT NOT NULL,
    "type" "EventType" NOT NULL,
    "countryCode" CHAR(2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScholarshipEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resource" (
    "id" TEXT NOT NULL,
    "type" "ResourceType" NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT,
    "fileUrl" TEXT,
    "status" "ScholarshipStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobLock" (
    "name" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobLock_pkey" PRIMARY KEY ("name")
);

-- CreateIndex
CREATE UNIQUE INDEX "Scholarship_slug_key" ON "Scholarship"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Scholarship_sourceUrl_key" ON "Scholarship"("sourceUrl");

-- CreateIndex
CREATE UNIQUE INDEX "Scholarship_dedupeKey_key" ON "Scholarship"("dedupeKey");

-- CreateIndex
CREATE INDEX "Scholarship_status_deadline_idx" ON "Scholarship"("status", "deadline");

-- CreateIndex
CREATE INDEX "Scholarship_status_publishedAt_idx" ON "Scholarship"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Scholarship_hostCountry_fundingType_idx" ON "Scholarship"("hostCountry", "fundingType");

-- CreateIndex
CREATE INDEX "Scholarship_hostRegion_idx" ON "Scholarship"("hostRegion");

-- CreateIndex
CREATE INDEX "Scholarship_englishRequirement_idx" ON "Scholarship"("englishRequirement");

-- CreateIndex
CREATE INDEX "Scholarship_openToAfricanStudents_idx" ON "Scholarship"("openToAfricanStudents");

-- CreateIndex
CREATE INDEX "Scholarship_degreeLevels_idx" ON "Scholarship" USING GIN ("degreeLevels");

-- CreateIndex
CREATE INDEX "Scholarship_eligibleCountries_idx" ON "Scholarship" USING GIN ("eligibleCountries");

-- CreateIndex
CREATE INDEX "Scholarship_eligibleRegions_idx" ON "Scholarship" USING GIN ("eligibleRegions");

-- CreateIndex
CREATE INDEX "Scholarship_fieldsOfStudy_idx" ON "Scholarship" USING GIN ("fieldsOfStudy");

-- CreateIndex
CREATE INDEX "Scholarship_tags_idx" ON "Scholarship" USING GIN ("tags");

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_email_key" ON "AdminUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- CreateIndex
CREATE INDEX "Bookmark_scholarshipId_idx" ON "Bookmark"("scholarshipId");

-- CreateIndex
CREATE INDEX "DeadlineAlertLog_scholarshipId_idx" ON "DeadlineAlertLog"("scholarshipId");

-- CreateIndex
CREATE UNIQUE INDEX "DeadlineAlertLog_userId_scholarshipId_daysBefore_key" ON "DeadlineAlertLog"("userId", "scholarshipId", "daysBefore");

-- CreateIndex
CREATE UNIQUE INDEX "IngestionSource_url_key" ON "IngestionSource"("url");

-- CreateIndex
CREATE INDEX "IngestionRun_sourceId_startedAt_idx" ON "IngestionRun"("sourceId", "startedAt");

-- CreateIndex
CREATE INDEX "ScholarshipEvent_type_createdAt_idx" ON "ScholarshipEvent"("type", "createdAt");

-- CreateIndex
CREATE INDEX "ScholarshipEvent_scholarshipId_createdAt_idx" ON "ScholarshipEvent"("scholarshipId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Resource_slug_key" ON "Resource"("slug");

-- CreateIndex
CREATE INDEX "Resource_status_type_idx" ON "Resource"("status", "type");

-- AddForeignKey
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_scholarshipId_fkey" FOREIGN KEY ("scholarshipId") REFERENCES "Scholarship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChecklistProgress" ADD CONSTRAINT "ChecklistProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChecklistProgress" ADD CONSTRAINT "ChecklistProgress_scholarshipId_fkey" FOREIGN KEY ("scholarshipId") REFERENCES "Scholarship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeadlineAlertLog" ADD CONSTRAINT "DeadlineAlertLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeadlineAlertLog" ADD CONSTRAINT "DeadlineAlertLog_scholarshipId_fkey" FOREIGN KEY ("scholarshipId") REFERENCES "Scholarship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngestionRun" ADD CONSTRAINT "IngestionRun_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "IngestionSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScholarshipEvent" ADD CONSTRAINT "ScholarshipEvent_scholarshipId_fkey" FOREIGN KEY ("scholarshipId") REFERENCES "Scholarship"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Application invariants not expressible in Prisma schema.
ALTER TABLE "DeadlineAlertLog" ADD CONSTRAINT "DeadlineAlertLog_daysBefore_check" CHECK ("daysBefore" IN (14, 3));
ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_gpa_check" CHECK ("minGpa" IS NULL OR ("gpaScale" IS NOT NULL AND "minGpa" >= 0 AND "minGpa" <= "gpaScale"));
ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_deadline_check" CHECK (NOT "isRolling" OR "deadline" IS NULL);
ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_confidence_check" CHECK ("aiConfidence" IS NULL OR "aiConfidence" BETWEEN 0 AND 1);
ALTER TABLE "Scholarship" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdminUser" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Bookmark" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChecklistProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DeadlineAlertLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "IngestionSource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "IngestionRun" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SiteSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ScholarshipEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Resource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "JobLock" ENABLE ROW LEVEL SECURITY;
