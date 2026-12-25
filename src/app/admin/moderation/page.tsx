import { notFound } from "next/navigation";
import { ReportList, type ReportRow } from "@/components/AdminTools";
import { sql } from "@/lib/db";
import { getSession, isModerator } from "@/lib/session";
export default async function Page() {
  const { user } = await getSession();
  if (!isModerator(user)) return user?.role === "editor" ? <p className="text-mute">Reports are handled by moderators and administrators.</p> : notFound();
  const rows = await sql<ReportRow[]>`select r.target_type, r.target_id::text, array_agg(distinct r.reason) as reasons, count(*)::int as n, coalesce(p.title || ' — ' || p.body, c.body) as text, coalesce(p.chapter, c.chapter) as chapter, u.display_name as author
    from reports r left join posts p on r.target_type = 'post' and p.id = r.target_id left join comments c on r.target_type = 'comment' and c.id = r.target_id join users u on u.id = coalesce(p.user_id, c.user_id)
    where r.status = 'open' group by 1, 2, p.title, p.body, c.body, p.chapter, c.chapter, u.display_name order by n desc`;
  return <ReportList rows={[...rows]} />;
}
