import type { SupabaseClient } from "@supabase/supabase-js";

export function n(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function nOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function fetchAll<T>(
  supabase: SupabaseClient,
  table: string,
  build?: (query: ReturnType<SupabaseClient["from"]>) => unknown,
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  let from = 0;
  for (;;) {
    let query = supabase.from(table).select("*").range(from, from + pageSize - 1);
    if (build) query = build(query as never) as typeof query;
    const { data, error } = await query;
    if (error) throw error;
    const chunk = (data ?? []) as T[];
    rows.push(...chunk);
    if (chunk.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

export async function currentUserId(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("يجب تسجيل الدخول");
  return data.user.id;
}
