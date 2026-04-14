/**
 * Service to handle offline data synchronization
 */
export const syncOfflineTransactions = async () => {
  const pending = localStorage.getItem('pending_transactions');
  if (!pending) return;

  const transactions = JSON.parse(pending);
  const remaining = [];

  for (const tx of transactions) {
    try {
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tx),
      });

      if (!response.ok) {
        remaining.push(tx);
      }
    } catch (err) {
      remaining.push(tx);
    }
  }

  if (remaining.length > 0) {
    localStorage.setItem('pending_transactions', JSON.stringify(remaining));
  } else {
    localStorage.removeItem('pending_transactions');
  }
};

export const saveOfflineTransaction = (transaction: any) => {
  const pending = localStorage.getItem('pending_transactions');
  const transactions = pending ? JSON.parse(pending) : [];
  transactions.push(transaction);
  localStorage.setItem('pending_transactions', JSON.stringify(transactions));
};
