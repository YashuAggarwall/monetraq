export default function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];

  for (const entry of balances) {
    if (entry.netBalance > 0) {
      creditors.push({ user: entry.user, amount: entry.netBalance });
    } else if (entry.netBalance < 0) {
      debtors.push({ user: entry.user, amount: -entry.netBalance });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const payment = Math.min(debtor.amount, creditor.amount);

    transactions.push({
      from: debtor.user,
      to: creditor.user,
      amount: payment,
    });

    debtor.amount -= payment;
    creditor.amount -= payment;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transactions;
}
