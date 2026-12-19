-- CreateTable
CREATE TABLE "mutual_fund_holdings" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "schemeCode" INTEGER NOT NULL,
    "schemeName" TEXT NOT NULL,
    "units" DECIMAL(14,4) NOT NULL,
    "investedAmount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mutual_fund_holdings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mutual_fund_holdings_userId_idx" ON "mutual_fund_holdings"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "mutual_fund_holdings_userId_schemeCode_key" ON "mutual_fund_holdings"("userId", "schemeCode");

-- AddForeignKey
ALTER TABLE "mutual_fund_holdings" ADD CONSTRAINT "mutual_fund_holdings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
