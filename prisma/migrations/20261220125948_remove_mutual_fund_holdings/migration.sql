/*
  Warnings:

  - You are about to drop the `mutual_fund_holdings` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "mutual_fund_holdings" DROP CONSTRAINT "mutual_fund_holdings_userId_fkey";

-- DropTable
DROP TABLE "mutual_fund_holdings";
