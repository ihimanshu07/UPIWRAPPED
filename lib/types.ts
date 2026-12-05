/** The normalized shape every parser adapter must produce. */
export interface Transaction {
  id: string;
  /** Local-time date of the transaction. */
  date: Date;
  /** Always a positive number. Direction lives in `type`. */
  amount: number;
  type: 'debit' | 'credit';
  /** Cleaned counterparty name: "Swiggy", "Rahul Sharma", "IRCTC". */
  merchant: string;
  /** The untouched description cell, kept for debugging and card copy. */
  rawDescription: string;
}

export type Category =
  | 'Food'
  | 'Travel'
  | 'Shopping'
  | 'Subscriptions'
  | 'Groceries'
  | 'Bills'
  | 'Entertainment'
  | 'Health'
  | 'People'
  | 'Investments'
  | 'Other';

/** A transaction with its category attached, which is what analytics consumes. */
export interface CategorizedTransaction extends Transaction {
  category: Category;
}

/** Where the data in the store came from, shown in the UI and used in tests. */
export type DataSource = 'sample' | 'csv' | 'pdf';
