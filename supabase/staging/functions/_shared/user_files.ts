// Every stored file belonging to one person, across the private photo buckets (folders are <uid>/<item id>/<file>).
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.121.0';

export const PHOTO_BUCKETS = ['meal-photos', 'meter-photos', 'report-photos'] as const;

export async function userFiles(db: SupabaseClient, uid: string): Promise<{bucket: string; path: string}[]> {
  const out: {bucket: string; path: string}[] = [];
  for (const bucket of PHOTO_BUCKETS) {
    const stack = [uid];
    while (stack.length) {
      const dir = stack.pop()!;
      for (let offset = 0; ; offset += 1000) {
        const {data, error} = await db.storage.from(bucket).list(dir, {limit: 1000, offset});
        if (error) throw error;
        for (const item of data ?? []) {
          // Folders have no id in Supabase Storage listings.
          if (item.id === null) stack.push(`${dir}/${item.name}`);
          else out.push({bucket, path: `${dir}/${item.name}`});
        }
        if (!data || data.length < 1000) break;
      }
    }
  }
  return out;
}
