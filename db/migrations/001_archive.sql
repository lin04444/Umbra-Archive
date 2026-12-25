-- UMBRA archive: canonical lore, its provenance and its spoiler thresholds.
create extension if not exists pg_trgm;

create type entity_kind as enum ('character','location','faction','event','memory','echo','creature','ability','concept');
create type editorial_status as enum ('draft','unverified','verified','published','rejected');
create type info_status as enum ('confirmed','incomplete','speculative');
-- How a chapter threshold was obtained. 'cited': the source cites that chapter.
-- 'arc_start'/'arc_end': only the volume is known; arc_end is the conservative choice.
create type threshold_basis as enum ('cited','arc_start','arc_end','editorial');

create table sources (
  id text primary key,
  title text not null,
  url text,
  kind text not null check (kind in ('official','wiki','retail','community','editorial')),
  license text not null,
  permission text not null,
  availability text not null default 'available' check (availability in ('available','partial','blocked','retired')),
  attribution text not null,
  notes text,
  checked_at timestamptz
);

create table narrative_arcs (
  id text primary key,
  position int not null unique,
  title text not null,
  chapter_start int not null check (chapter_start >= 1),
  chapter_end int check (chapter_end >= chapter_start),
  summary text,
  summary_revealed_at int,
  source_id text not null references sources,
  source_locator text,
  editorial editorial_status not null default 'unverified',
  updated_at timestamptz not null default now()
);

create table chapters (
  number int primary key check (number >= 1),
  title text,
  arc_id text references narrative_arcs,
  summary text,
  official_url text,
  source_id text references sources,
  editorial editorial_status not null default 'published',
  updated_at timestamptz not null default now()
);

create table entities (
  id text primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind entity_kind not null,
  revealed_at int not null check (revealed_at >= 1),
  basis threshold_basis not null,
  info info_status not null default 'confirmed',
  editorial editorial_status not null default 'unverified',
  featured boolean not null default false,
  dataset text not null default 'production' check (dataset in ('production','demo')),
  source_id text not null references sources,
  source_locator text,
  content_hash text,
  updated_at timestamptz not null default now()
);
create index on entities (kind, revealed_at) where editorial = 'published';

create table entity_names (
  id text primary key,
  entity_id text not null references entities on delete cascade,
  name text not null,
  name_type text not null check (name_type in ('primary','alias','true_name','title')),
  revealed_at int not null check (revealed_at >= 1),
  basis threshold_basis not null,
  editorial editorial_status not null default 'unverified',
  source_id text not null references sources,
  source_locator text,
  content_hash text,
  updated_at timestamptz not null default now()
);
create index on entity_names (entity_id, revealed_at);
create index entity_names_trgm on entity_names using gin (name gin_trgm_ops);

-- Each kind has its own typed set of attributes, so a Memory (tier, type) and an
-- Echo (class, origin creature) are different models with the same versioning.
create table attribute_definitions (
  kind entity_kind not null,
  key text not null,
  label text not null,
  allowed text[],
  multi boolean not null default false,
  filterable boolean not null default true,
  position int not null default 0,
  primary key (kind, key)
);

create table entity_states (
  id text primary key,
  entity_id text not null references entities on delete cascade,
  kind entity_kind not null,
  key text not null,
  value text not null,
  revealed_at int not null check (revealed_at >= 1),
  superseded_at int check (superseded_at > revealed_at),
  basis threshold_basis not null,
  info info_status not null default 'confirmed',
  editorial editorial_status not null default 'unverified',
  source_id text not null references sources,
  source_locator text,
  content_hash text,
  updated_at timestamptz not null default now(),
  foreign key (kind, key) references attribute_definitions
);
create index on entity_states (entity_id, key, revealed_at);
create index on entity_states (key, value);

create table facts (
  id text primary key,
  entity_id text not null references entities on delete cascade,
  section text not null check (section in
    ('overview','biography','appearance','aspect','flaw','attribute','ability','soul','description','history',
     'capability','habitat','origin','encounter','leadership','influence','mechanic','significance','ownership')),
  title text,
  body text not null check (length(body) between 10 and 1200),
  position int not null default 0,
  revealed_at int not null check (revealed_at >= 1),
  superseded_at int check (superseded_at > revealed_at),
  basis threshold_basis not null,
  info info_status not null default 'confirmed',
  editorial editorial_status not null default 'unverified',
  source_id text not null references sources,
  source_locator text,
  content_hash text,
  updated_at timestamptz not null default now(),
  tsv tsvector generated always as (to_tsvector('english', coalesce(title,'') || ' ' || body)) stored
);
create index on facts (entity_id, revealed_at);
create index on facts using gin (tsv);

create table connection_types (
  key text primary key,
  label text not null,
  inverse_label text not null,
  mutual boolean not null default false,
  family text not null check (family in ('personal','membership','place','ownership','event','power','other'))
);

create table connections (
  id text primary key,
  from_id text not null references entities on delete cascade,
  to_id text not null references entities on delete cascade,
  type text not null references connection_types,
  note text,
  revealed_at int not null check (revealed_at >= 1),
  superseded_at int check (superseded_at > revealed_at),
  basis threshold_basis not null,
  info info_status not null default 'confirmed',
  editorial editorial_status not null default 'unverified',
  source_id text not null references sources,
  source_locator text,
  content_hash text,
  updated_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create index on connections (from_id);
create index on connections (to_id);
create unique index connections_natural on connections (from_id, to_id, type, revealed_at);

create table event_details (
  entity_id text primary key references entities on delete cascade,
  lane text not null check (lane in ('story','world','nightmare','faction')),
  chapter_start int,
  chapter_end int check (chapter_end >= chapter_start),
  -- Relative in-universe order. NULL means the source gives no reliable order.
  chrono_order numeric,
  chrono_label text,
  chrono_certainty text not null default 'unknown' check (chrono_certainty in ('certain','relative','unknown'))
);

create table map_placements (
  entity_id text primary key references entities on delete cascade,
  map text not null check (map in ('dream-realm','waking-world')),
  x real not null check (x between 0 and 1000),
  y real not null check (y between 0 and 1000),
  radius real check (radius > 0),
  layer text not null check (layer in ('region','settlement','landmark','natural','historical','territory')),
  -- 'schematic': position is layout only, no canonical geography implied.
  precision text not null default 'schematic' check (precision in ('confirmed','approximate','schematic','fan')),
  note text
);

create table quiz_questions (
  id text primary key,
  category text not null check (category in ('characters','world','power','factions','memories','story')),
  difficulty int not null check (difficulty between 1 and 3),
  prompt text not null,
  choices jsonb not null,
  answer int not null,
  explanation text not null,
  revealed_at int not null check (revealed_at >= 1),
  entity_id text references entities on delete set null,
  editorial editorial_status not null default 'unverified',
  source_id text not null references sources,
  source_locator text,
  content_hash text,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 6
         and answer >= 0 and answer < jsonb_array_length(choices))
);

create table assets (
  id text primary key,
  entity_id text not null references entities on delete cascade,
  mime text not null check (mime in ('image/png','image/jpeg','image/webp','image/avif')),
  bytes bytea not null check (octet_length(bytes) <= 4194304),
  alt text not null,
  credit text not null,
  license text not null,
  revealed_at int not null check (revealed_at >= 1),
  editorial editorial_status not null default 'unverified',
  created_at timestamptz not null default now()
);

create table fact_embeddings (
  fact_id text primary key references facts on delete cascade,
  model text not null,
  content_hash text,
  embedding real[] not null
);

-- ── Pipeline bookkeeping ────────────────────────────────────────────────────
create table dataset_versions (
  id serial primary key,
  version text not null,
  checksum text not null,
  dataset text not null,
  imported_at timestamptz not null default now(),
  totals jsonb not null default '{}'
);
create table import_runs (
  id serial primary key,
  origin text not null,
  dataset text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running','succeeded','failed','rejected')),
  inserted int not null default 0,
  updated int not null default 0,
  unchanged int not null default 0,
  withheld int not null default 0
);
create table import_messages (
  id bigserial primary key,
  run_id int not null references import_runs on delete cascade,
  level text not null check (level in ('info','warning','error')),
  record_type text,
  record_id text,
  message text not null
);
create table review_items (
  id bigserial primary key,
  record_type text not null,
  record_id text not null,
  reason text not null,
  detail text,
  status text not null default 'open' check (status in ('open','approved','rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid,
  unique (record_type, record_id, reason)
);
create table record_revisions (
  id bigserial primary key,
  record_type text not null,
  record_id text not null,
  operation text not null,
  snapshot jsonb not null,
  actor text,
  at timestamptz not null default now()
);
create index on record_revisions (record_type, record_id);

create function log_revision() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(old) - 'updated_at') = (to_jsonb(new) - 'updated_at') then return new; end if;
  insert into record_revisions (record_type, record_id, operation, snapshot, actor)
  values (tg_table_name, coalesce(to_jsonb(old)->>'id', to_jsonb(old)->>'entity_id'), lower(tg_op),
          to_jsonb(old) - 'tsv' - 'bytes', nullif(current_setting('umbra.actor', true), ''));
  if tg_op = 'DELETE' then return old; end if;
  new.updated_at := now();
  return new;
end $$;

-- A child record may never be visible before what it describes.
create function check_threshold() returns trigger language plpgsql as $$
declare floor_at int;
begin
  if tg_table_name = 'connections' then
    select max(revealed_at) into floor_at from entities where id in (new.from_id, new.to_id);
  else
    select revealed_at into floor_at from entities where id = new.entity_id;
  end if;
  if new.revealed_at < floor_at then
    raise exception 'spoiler threshold % of %.% is earlier than its subject (%)', new.revealed_at, tg_table_name, new.id, floor_at
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- Raising an entity's threshold carries its records along, so nothing is orphaned early.
create function lift_children() returns trigger language plpgsql as $$
begin
  if new.revealed_at > old.revealed_at then
    update entity_names  set revealed_at = new.revealed_at where entity_id = new.id and revealed_at < new.revealed_at;
    update entity_states set revealed_at = new.revealed_at, superseded_at = case when superseded_at > new.revealed_at then superseded_at end
      where entity_id = new.id and revealed_at < new.revealed_at;
    update facts         set revealed_at = new.revealed_at, superseded_at = case when superseded_at > new.revealed_at then superseded_at end
      where entity_id = new.id and revealed_at < new.revealed_at;
    update connections   set revealed_at = new.revealed_at, superseded_at = case when superseded_at > new.revealed_at then superseded_at end
      where new.id in (from_id, to_id) and revealed_at < new.revealed_at;
    update assets        set revealed_at = new.revealed_at where entity_id = new.id and revealed_at < new.revealed_at;
  end if;
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['entities','entity_names','entity_states','facts','connections','quiz_questions','narrative_arcs'] loop
    execute format('create trigger revisions before update or delete on %I for each row execute function log_revision()', t);
  end loop;
  foreach t in array array['entity_names','entity_states','facts','connections','assets'] loop
    execute format('create trigger threshold before insert or update on %I for each row execute function check_threshold()', t);
  end loop;
end $$;
create trigger lift after update of revealed_at on entities for each row execute function lift_children();
