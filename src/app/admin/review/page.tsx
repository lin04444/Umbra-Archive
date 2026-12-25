import { ReviewList, type ReviewRow } from "@/components/AdminTools";
import { sql } from "@/lib/db";
import { editorPage } from "@/lib/guard";
export default async function Page() {
  await editorPage();
  const rows = await sql<ReviewRow[]>`select r.id::text, r.record_type, r.record_id, r.reason, r.detail,
      case r.record_type when 'facts' then (select f.body from facts f where f.id = r.record_id) when 'entities' then r.record_id
        when 'connections' then (select from_id || ' → ' || type || ' → ' || to_id || coalesce(': ' || note, '') from connections c where c.id = r.record_id)
        when 'entity_states' then (select entity_id || ', ' || key || ': ' || value from entity_states s where s.id = r.record_id)
        when 'entity_names' then (select entity_id || ': ' || name from entity_names n where n.id = r.record_id) when 'quiz_questions' then (select prompt from quiz_questions q where q.id = r.record_id) end as text
    from review_items r where status = 'open' order by reason, id limit 300`;
  return <ReviewList rows={[...rows]} />;
}
