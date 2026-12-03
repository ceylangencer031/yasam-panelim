export type PersonDebtDirection = "receivable" | "payable";

export interface PersonDebtItem {
  id: string;
  personName: string;
  direction: PersonDebtDirection;
  totalAmount: number;
  paidAmount: number;
  dueDate: string | null;
  note: string;
  createdAt: string;
  settledAt: string | null;
}
