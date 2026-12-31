-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mfaLastUsedStep" INTEGER,
ADD COLUMN     "mfaFailedAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mfaLockoutLevel" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "mfaLockedUntil" TIMESTAMP(3);
