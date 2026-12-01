-- Phase 12: account deletion timestamp.
-- Additive column; existing rows keep deletedAt = NULL.
ALTER TABLE "User" ADD COLUMN "deletedAt" TIMESTAMP(3);
