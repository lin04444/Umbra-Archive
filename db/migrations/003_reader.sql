-- The spoiler engine. Reader-facing queries run as role umbra_reader, which has
-- no grant on any archive table: only on the views below, all bounded by
-- reader.chapter_limit(). An unset limit is 0, so a mistake shows nothing.
do $$ begin
  if not exists (select from pg_roles where rolname = 'umbra_reader') then create role umbra_reader nologin; end if;
end $$;
do $$ begin execute format('grant umbra_reader to %I', current_user); end $$;

create schema reader;
grant usage on schema reader, public to umbra_reader;

create function reader.chapter_limit() returns int language sql stable as
$$ select coalesce(nullif(current_setting('umbra.chapter', true), '')::int, 0) $$;
create function reader.mode() returns text language sql stable as
$$ select coalesce(nullif(current_setting('umbra.mode', true), ''), 'strict') $$;
create function reader.user_id() returns uuid language sql stable as
$$ select nullif(current_setting('umbra.user', true), '')::uuid $$;
-- A future end-point is itself a spoiler, so it reads as "still current".
create function reader.known(n int) returns int language sql stable as
$$ select case when n <= reader.chapter_limit() then n end $$;

create view reader.sources with (security_barrier) as
  select id, title, url, kind, license, attribution from sources;

create view reader.arcs with (security_barrier) as
  select id, position, title, chapter_start, reader.known(chapter_end) as chapter_end,
         case when summary_revealed_at <= reader.chapter_limit() then summary end as summary, source_id
  from narrative_arcs where editorial = 'published' and chapter_start <= reader.chapter_limit();

create view reader.chapters with (security_barrier) as
  select number, title, arc_id, summary, official_url from chapters
  where editorial = 'published' and number <= reader.chapter_limit();

create view reader.names with (security_barrier) as
  select n.id, n.entity_id, n.name, n.name_type, n.revealed_at, n.source_id, n.source_locator
  from entity_names n join entities e on e.id = n.entity_id
  where n.editorial = 'published' and e.editorial = 'published'
    and n.revealed_at <= reader.chapter_limit() and e.revealed_at <= reader.chapter_limit();

create view reader.entities with (security_barrier) as
  select e.id, e.slug, e.kind, e.revealed_at, e.info, e.featured, e.dataset, e.source_id, e.source_locator, n.name,
    (select f.body from facts f where f.entity_id = e.id and f.section = 'overview' and f.editorial = 'published'
       and f.revealed_at <= reader.chapter_limit()
       and (f.superseded_at is null or f.superseded_at > reader.chapter_limit())
     order by f.position, f.revealed_at desc limit 1) as summary,
    (select a.id from assets a where a.entity_id = e.id and a.editorial = 'published'
       and a.revealed_at <= reader.chapter_limit() order by a.revealed_at desc limit 1) as image_id
  from entities e
  cross join lateral (
    select name from entity_names n where n.entity_id = e.id and n.name_type = 'primary' and n.editorial = 'published'
      and n.revealed_at <= reader.chapter_limit() order by n.revealed_at desc limit 1) n
  where e.editorial = 'published' and e.revealed_at <= reader.chapter_limit();

create view reader.states with (security_barrier) as
  select s.id, s.entity_id, s.key, d.label, d.position, d.multi, s.value, s.revealed_at,
         reader.known(s.superseded_at) as superseded_at, s.basis, s.info, s.source_id, s.source_locator
  from entity_states s join attribute_definitions d on d.kind = s.kind and d.key = s.key
  join entities e on e.id = s.entity_id and e.editorial = 'published'
  where s.editorial = 'published' and s.revealed_at <= reader.chapter_limit();

create view reader.current_states with (security_barrier) as
  select * from (
    select s.*, rank() over (partition by entity_id, key order by revealed_at desc) as recency from reader.states s
    where superseded_at is null) x
  where multi or recency = 1;

create view reader.facts with (security_barrier) as
  select f.id, f.entity_id, f.section, f.title, f.body, f.position, f.revealed_at,
         reader.known(f.superseded_at) as superseded_at, f.basis, f.info, f.source_id, f.source_locator, f.tsv
  from facts f join entities e on e.id = f.entity_id and e.editorial = 'published'
  where f.editorial = 'published' and f.revealed_at <= reader.chapter_limit();

create view reader.connections with (security_barrier) as
  select c.id, c.from_id, c.to_id, c.type, t.label, t.inverse_label, t.mutual, t.family, c.note, c.revealed_at,
         reader.known(c.superseded_at) as superseded_at, c.basis, c.info, c.source_id, c.source_locator
  from connections c join connection_types t on t.key = c.type
  join entities a on a.id = c.from_id and a.editorial = 'published'
  join entities b on b.id = c.to_id and b.editorial = 'published'
  where c.editorial = 'published' and c.revealed_at <= reader.chapter_limit();

create view reader.events with (security_barrier) as
  select e.id, e.slug, e.name, e.summary, e.revealed_at, e.info, d.lane, reader.known(d.chapter_start) as chapter_start,
         reader.known(d.chapter_end) as chapter_end, d.chrono_order, d.chrono_label, d.chrono_certainty
  from reader.entities e join event_details d on d.entity_id = e.id;

create view reader.placements with (security_barrier) as
  select p.*, e.slug, e.name, e.summary, e.revealed_at from reader.entities e join map_placements p on p.entity_id = e.id;

create view reader.quiz with (security_barrier) as
  select q.id, q.category, q.difficulty, q.prompt, q.choices, q.revealed_at, q.entity_id
  from quiz_questions q where q.editorial = 'published' and q.revealed_at <= reader.chapter_limit();

create view reader.assets with (security_barrier) as
  select a.id, a.entity_id, a.mime, a.bytes, a.alt, a.credit, a.license
  from assets a join entities e on e.id = a.entity_id and e.editorial = 'published'
  where a.editorial = 'published' and a.revealed_at <= reader.chapter_limit();

create view reader.embeddings with (security_barrier) as
  select m.fact_id, m.model, m.embedding from fact_embeddings m join facts f on f.id = m.fact_id
  join entities e on e.id = f.entity_id and e.editorial = 'published'
  where f.editorial = 'published' and f.revealed_at <= reader.chapter_limit();

-- Answers only leave the database through a graded attempt.
create function reader.grade(q text, choice int) returns table (correct boolean, answer int, explanation text)
language sql stable security definer set search_path = public, pg_temp as $$
  select choice = answer, answer, explanation from quiz_questions
  where id = q and editorial = 'published' and revealed_at <= reader.chapter_limit() $$;

-- ── Click to Reveal ─────────────────────────────────────────────────────────
-- Outside 'reveal' mode these return nothing: not a row, not a count.
create function reader.sealed_records(e text) returns table (id text, record text, section text, revealed_at int)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from (
    select f.id, 'fact', f.section, f.revealed_at from facts f where f.entity_id = e and f.editorial = 'published'
    union all
    select c.id, 'connection', 'relationship', c.revealed_at from connections c
      where e in (c.from_id, c.to_id) and c.editorial = 'published'
    union all
    select s.id, 'state', s.key, s.revealed_at from entity_states s where s.entity_id = e and s.editorial = 'published'
  ) r(id, record, section, revealed_at)
  where reader.mode() = 'reveal' and r.revealed_at > reader.chapter_limit()
    and exists (select from reader.entities x where x.id = e)
  order by r.revealed_at limit 200 $$;

create function reader.sealed_entities(k entity_kind) returns table (token text, revealed_at int)
language sql stable security definer set search_path = public, pg_temp as $$
  select md5('umbra-seal:' || id), revealed_at from entities
  where reader.mode() = 'reveal' and kind = k and editorial = 'published' and revealed_at > reader.chapter_limit()
  order by revealed_at limit 60 $$;

create function reader.unseal(r text) returns table (title text, body text, revealed_at int)
language sql stable security definer set search_path = public, pg_temp as $$
  with nm as (
    select e.id, (select n.name from entity_names n where n.entity_id = e.id and n.name_type = 'primary'
                  and n.editorial = 'published' order by n.revealed_at limit 1) as name
    from entities e where e.editorial = 'published')
  select * from (
    select f.title, f.body, f.revealed_at from facts f where f.id = r and f.editorial = 'published'
    union all
    select t.label, a.name || ' — ' || lower(t.label) || ' — ' || b.name, c.revealed_at
      from connections c join connection_types t on t.key = c.type join nm a on a.id = c.from_id join nm b on b.id = c.to_id
      where c.id = r and c.editorial = 'published'
    union all
    select d.label, s.value, s.revealed_at from entity_states s
      join attribute_definitions d on d.kind = s.kind and d.key = s.key where s.id = r and s.editorial = 'published'
    union all
    select nm.name, (select f.body from facts f where f.entity_id = e.id and f.section = 'overview'
             and f.editorial = 'published' order by f.revealed_at limit 1), e.revealed_at
      from entities e join nm on nm.id = e.id where md5('umbra-seal:' || e.id) = r
  ) x(title, body, revealed_at) where reader.mode() = 'reveal' $$;

grant select on all tables in schema reader to umbra_reader;
revoke all on all functions in schema reader from public;
grant execute on all functions in schema reader to umbra_reader;

-- ── Private data: row-level security keyed on the session's user ────────────
do $$ declare t text; begin
  foreach t in array array['preferences','reading_sessions','chapter_marks','notes','favorites','recent_views','theories',
    'theory_nodes','theory_edges','theory_revisions','quiz_attempts','conversations','messages','post_bookmarks','user_blocks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select, insert, update, delete on %I to umbra_reader', t);
    execute format('create policy own on %I to umbra_reader using (user_id = reader.user_id()) with check (user_id = reader.user_id())', t);
  end loop;
end $$;

create function reader.hidden_author(a uuid) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from user_blocks b where (b.user_id = reader.user_id() and b.target_id = a)
                    or (b.user_id = a and b.target_id = reader.user_id() and b.kind = 'block')) $$;
create function reader.may_post() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from users where id = reader.user_id() and not is_guest and not suspended) $$;
grant execute on function reader.hidden_author(uuid), reader.may_post() to umbra_reader;

alter table posts enable row level security;
alter table comments enable row level security;
alter table reactions enable row level security;
alter table reports enable row level security;
grant select, insert, delete on posts, comments, reactions to umbra_reader;
grant insert on reports to umbra_reader;
create policy see on posts for select to umbra_reader
  using (chapter <= reader.chapter_limit() and not hidden and not reader.hidden_author(user_id));
create policy add on posts for insert to umbra_reader with check (user_id = reader.user_id() and reader.may_post() and not hidden);
create policy del on posts for delete to umbra_reader using (user_id = reader.user_id());
create policy see on comments for select to umbra_reader
  using (chapter <= reader.chapter_limit() and not hidden and not reader.hidden_author(user_id)
         and exists (select from posts p where p.id = post_id));
create policy add on comments for insert to umbra_reader with check (user_id = reader.user_id() and reader.may_post() and not hidden
         and exists (select from posts p where p.id = post_id));
create policy del on comments for delete to umbra_reader using (user_id = reader.user_id());
create policy see on reactions for select to umbra_reader using (exists (select from posts p where p.id = post_id));
create policy add on reactions for insert to umbra_reader with check (user_id = reader.user_id() and reader.may_post()
         and exists (select from posts p where p.id = post_id));
create policy del on reactions for delete to umbra_reader using (user_id = reader.user_id());
create policy add on reports for insert to umbra_reader with check (reporter_id = reader.user_id() and reader.may_post());
grant usage on all sequences in schema public to umbra_reader;

create view reader.profiles with (security_barrier) as
  select u.id, u.display_name, u.bio, u.role, u.created_at from users u join preferences p on p.user_id = u.id
  where not u.is_guest and (p.community_visible or u.id = reader.user_id());
create view reader.authors with (security_barrier) as
  select u.id, u.display_name, u.role from users u
  where exists (select from posts p where p.user_id = u.id) or exists (select from comments c where c.user_id = u.id);
grant select on reader.profiles, reader.authors to umbra_reader;
