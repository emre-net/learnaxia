-- Align database FK ON DELETE behaviors with schema.prisma so item/module/collection/solvedQuestion/user deletions cascade cleanly
-- and update user_scores.tier default from legacy 'seed' to 'bronze'.

-- CollectionItem
ALTER TABLE "CollectionItem" DROP CONSTRAINT IF EXISTS "CollectionItem_collectionId_fkey";
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CollectionItem" DROP CONSTRAINT IF EXISTS "CollectionItem_moduleId_fkey";
ALTER TABLE "CollectionItem" ADD CONSTRAINT "CollectionItem_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ItemProgress
ALTER TABLE "ItemProgress" DROP CONSTRAINT IF EXISTS "ItemProgress_itemId_fkey";
ALTER TABLE "ItemProgress" ADD CONSTRAINT "ItemProgress_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ItemProgress" DROP CONSTRAINT IF EXISTS "ItemProgress_userId_fkey";
ALTER TABLE "ItemProgress" ADD CONSTRAINT "ItemProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- SM2Progress
ALTER TABLE "SM2Progress" DROP CONSTRAINT IF EXISTS "SM2Progress_itemId_fkey";
ALTER TABLE "SM2Progress" ADD CONSTRAINT "SM2Progress_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SM2Progress" DROP CONSTRAINT IF EXISTS "SM2Progress_userId_fkey";
ALTER TABLE "SM2Progress" ADD CONSTRAINT "SM2Progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UserModuleLibrary
ALTER TABLE "UserModuleLibrary" DROP CONSTRAINT IF EXISTS "UserModuleLibrary_moduleId_fkey";
ALTER TABLE "UserModuleLibrary" ADD CONSTRAINT "UserModuleLibrary_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UserModuleLibrary" DROP CONSTRAINT IF EXISTS "UserModuleLibrary_userId_fkey";
ALTER TABLE "UserModuleLibrary" ADD CONSTRAINT "UserModuleLibrary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UserCollectionLibrary
ALTER TABLE "UserCollectionLibrary" DROP CONSTRAINT IF EXISTS "UserCollectionLibrary_collectionId_fkey";
ALTER TABLE "UserCollectionLibrary" ADD CONSTRAINT "UserCollectionLibrary_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UserCollectionLibrary" DROP CONSTRAINT IF EXISTS "UserCollectionLibrary_userId_fkey";
ALTER TABLE "UserCollectionLibrary" ADD CONSTRAINT "UserCollectionLibrary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UserContentAccess
ALTER TABLE "UserContentAccess" DROP CONSTRAINT IF EXISTS "UserContentAccess_userId_fkey";
ALTER TABLE "UserContentAccess" ADD CONSTRAINT "UserContentAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- LearningSession
ALTER TABLE "LearningSession" DROP CONSTRAINT IF EXISTS "LearningSession_moduleId_fkey";
ALTER TABLE "LearningSession" ADD CONSTRAINT "LearningSession_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LearningSession" DROP CONSTRAINT IF EXISTS "LearningSession_userId_fkey";
ALTER TABLE "LearningSession" ADD CONSTRAINT "LearningSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ItemSession
ALTER TABLE "ItemSession" DROP CONSTRAINT IF EXISTS "ItemSession_itemId_fkey";
ALTER TABLE "ItemSession" ADD CONSTRAINT "ItemSession_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ItemSession" DROP CONSTRAINT IF EXISTS "ItemSession_sessionId_fkey";
ALTER TABLE "ItemSession" ADD CONSTRAINT "ItemSession_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LearningSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ItemSession" DROP CONSTRAINT IF EXISTS "ItemSession_userId_fkey";
ALTER TABLE "ItemSession" ADD CONSTRAINT "ItemSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UserQuestionOverride
ALTER TABLE "UserQuestionOverride" DROP CONSTRAINT IF EXISTS "UserQuestionOverride_questionId_fkey";
ALTER TABLE "UserQuestionOverride" ADD CONSTRAINT "UserQuestionOverride_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UserQuestionOverride" DROP CONSTRAINT IF EXISTS "UserQuestionOverride_userId_fkey";
ALTER TABLE "UserQuestionOverride" ADD CONSTRAINT "UserQuestionOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UserRetention
ALTER TABLE "UserRetention" DROP CONSTRAINT IF EXISTS "UserRetention_userId_fkey";
ALTER TABLE "UserRetention" ADD CONSTRAINT "UserRetention_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Note
ALTER TABLE "Note" DROP CONSTRAINT IF EXISTS "Note_itemId_fkey";
ALTER TABLE "Note" ADD CONSTRAINT "Note_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Note" DROP CONSTRAINT IF EXISTS "Note_solvedQuestionId_fkey";
ALTER TABLE "Note" ADD CONSTRAINT "Note_solvedQuestionId_fkey" FOREIGN KEY ("solvedQuestionId") REFERENCES "SolvedQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UserScore default tier
ALTER TABLE "user_scores" ALTER COLUMN "tier" SET DEFAULT 'bronze';
UPDATE "user_scores" SET "tier" = 'bronze' WHERE "tier" = 'seed';
