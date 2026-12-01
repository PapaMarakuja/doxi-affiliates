/** Supabase caps each select at 1000 rows (PostgREST max-rows). */
export const SUPABASE_PAGE_SIZE = 1000;

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Reads every row of a query, page by page with `.range(from, to)`, until a short page.
 * `page` must build a fresh query each call and give it a stable order (e.g. `.order("id")` as tie-breaker).
 */
export async function selectAll<T>(
  page: (from: number, to: number) => PageResult<T>
): Promise<{ data: T[]; error: string | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const { data, error } = await page(from, from + SUPABASE_PAGE_SIZE - 1);
    if (error) return { data: [], error: error.message };
    rows.push(...(data ?? []));
    if (!data || data.length < SUPABASE_PAGE_SIZE) return { data: rows, error: null };
  }
}
