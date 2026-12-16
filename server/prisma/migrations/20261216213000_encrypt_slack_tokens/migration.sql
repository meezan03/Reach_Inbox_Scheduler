-- AlterTable
ALTER TABLE "SlackConnection" DROP COLUMN "botToken",
ADD COLUMN     "encryptedBotToken" TEXT NOT NULL,
ADD COLUMN     "encryptionIv" TEXT NOT NULL,
ADD COLUMN     "encryptionTag" TEXT NOT NULL;
