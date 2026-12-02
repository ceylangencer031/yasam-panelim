export interface RecurringTemplate {
  id: string;
  title: string;
  type: "expense" | "income";
  amount: number;
  accountId: string;
  categoryId: string;
  dayOfMonth: number;
}
