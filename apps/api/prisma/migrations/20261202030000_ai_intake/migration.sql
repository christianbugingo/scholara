ALTER TABLE "Scholarship" ADD COLUMN "intakeYear" INTEGER;
ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_intakeYear_check" CHECK ("intakeYear" IS NULL OR "intakeYear" BETWEEN 2000 AND 2200);
CREATE INDEX "IngestionSource_enabled_lastRunAt_idx" ON "IngestionSource"("enabled", "lastRunAt");
ALTER TABLE "IngestionSource" ALTER COLUMN "enabled" SET DEFAULT false;
