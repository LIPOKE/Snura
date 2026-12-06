import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { ExpenseRow } from "@/components/event/expenses";

type Raw = {
  id: string;
  item: string;
  category: Database["public"]["Enums"]["expense_category"];
  amount_cents: number;
  paid_by: string | null;
  receipt_path: string | null;
  reimbursed_at: string | null;
  created_by: string;
};

/** Výdavky pre zobrazenie: mená a krátko platné odkazy na bločky (súkromné úložisko). */
export async function toExpenseRows(
  supabase: SupabaseClient<Database>,
  rows: Raw[],
  nameOf: Map<string, string>,
  me: string,
  isManager: boolean,
): Promise<ExpenseRow[]> {
  const paths = rows.map((r) => r.receipt_path).filter((p): p is string => Boolean(p));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("receipts").createSignedUrls(paths, 600);
    for (const s of data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return rows.map((r) => ({
    id: r.id,
    item: r.item,
    category: r.category,
    amount_cents: r.amount_cents,
    paid_by: r.paid_by,
    paidByName: r.paid_by ? (nameOf.get(r.paid_by) ?? "člen") : "",
    receiptUrl: r.receipt_path ? (urls.get(r.receipt_path) ?? null) : null,
    reimbursed_at: r.reimbursed_at,
    canDelete: isManager || (r.created_by === me && !r.reimbursed_at),
  }));
}
