create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique check (email = lower(email)),
  password_hash text,
  display_name text not null default 'Reader' check (length(display_name) between 1 and 40),
  bio text not null default '' check (length(bio) <= 300),
  role text not null default 'reader' check (role in ('reader','moderator','editor','admin')),
  is_guest boolean not null default true,
  suspended boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  check (is_guest or email is not null)
);
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on sessions (user_id);
create table password_resets (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create table oauth_accounts (
  provider text not null,
  provider_id text not null,
  user_id uuid not null references users on delete cascade,
  primary key (provider, provider_id)
);
create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);

create table preferences (
  user_id uuid primary key references users on delete cascade,
  current_chapter int not null default 1 check (current_chapter between 1 and 10000),
  furthest_chapter int not null default 1,
  spoiler_mode text not null default 'strict' check (spoiler_mode in ('strict','reveal','full')),
  keep_unlocked boolean not null default false,
  onboarded boolean not null default false,
  interests text[] not null default '{}',
  tracking boolean not null default true,
  weekly_goal int not null default 0 check (weekly_goal between 0 and 1000),
  theme text not null default 'obsidian' check (theme in ('obsidian','eclipse','forgotten','nightmare')),
  glass int not null default 60 check (glass between 0 and 100),
  motion text not null default 'full' check (motion in ('full','reduced','off')),
  density text not null default 'comfortable' check (density in ('comfortable','compact')),
  font_scale int not null default 100 check (font_scale between 85 and 130),
  particles boolean not null default true,
  ambient boolean not null default false,
  community_visible boolean not null default false
);
create table reading_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  chapter_from int not null, chapter_to int not null, minutes int check (minutes between 0 and 1440),
  at timestamptz not null default now()
);
create index on reading_sessions (user_id, at);
create table chapter_marks (
  user_id uuid not null references users on delete cascade,
  chapter int not null check (chapter between 1 and 10000),
  read_at timestamptz,
  bookmarked boolean not null default false,
  primary key (user_id, chapter)
);
create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  entity_id text references entities on delete cascade,
  chapter int,
  body text not null check (length(body) between 1 and 8000),
  written_at_chapter int not null,
  updated_at timestamptz not null default now()
);
create index on notes (user_id);
create table favorites (
  user_id uuid not null references users on delete cascade,
  entity_id text not null references entities on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, entity_id)
);
create table recent_views (
  user_id uuid not null references users on delete cascade,
  entity_id text not null references entities on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, entity_id)
);
create table theories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  title text not null check (length(title) between 1 and 160),
  body text not null default '' check (length(body) <= 20000),
  status text not null default 'unresolved' check (status in ('unresolved','confirmed','disproven')),
  tags text[] not null default '{}',
  written_at_chapter int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on theories (user_id);
create table theory_nodes (
  id uuid primary key,
  theory_id uuid not null references theories on delete cascade,
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('note','entity','evidence')),
  entity_id text references entities on delete cascade,
  fact_id text references facts on delete cascade,
  text text not null default '' check (length(text) <= 2000),
  x real not null, y real not null
);
create index on theory_nodes (theory_id);
create table theory_edges (
  id uuid primary key,
  theory_id uuid not null references theories on delete cascade,
  user_id uuid not null references users on delete cascade,
  from_node uuid not null references theory_nodes on delete cascade,
  to_node uuid not null references theory_nodes on delete cascade,
  label text not null default '' check (length(label) <= 120)
);
create index on theory_edges (theory_id);
create table theory_revisions (
  id bigserial primary key,
  theory_id uuid not null references theories on delete cascade,
  user_id uuid not null references users on delete cascade,
  title text not null, body text not null, status text not null,
  written_at_chapter int not null,
  at timestamptz not null default now()
);
create table quiz_attempts (
  id bigserial primary key,
  user_id uuid not null references users on delete cascade,
  question_id text not null references quiz_questions on delete cascade,
  correct boolean not null,
  daily date,
  at timestamptz not null default now()
);
create index on quiz_attempts (user_id, at);
create table conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  title text not null,
  chapter_limit int not null,
  created_at timestamptz not null default now()
);
create table messages (
  id bigserial primary key,
  conversation_id uuid not null references conversations on delete cascade,
  user_id uuid not null references users on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  citations jsonb not null default '[]',
  at timestamptz not null default now()
);

-- ── Community ───────────────────────────────────────────────────────────────
create table posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('lore','theory','chapter')),
  title text not null check (length(title) between 3 and 160),
  body text not null check (length(body) between 1 and 10000),
  chapter int not null check (chapter between 1 and 10000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on posts (chapter, created_at desc);
create table comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null references users on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  chapter int not null check (chapter between 1 and 10000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on comments (post_id);
create table reactions (
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('insight','agree','doubt')),
  primary key (post_id, user_id, kind)
);
create table post_bookmarks (
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null references users on delete cascade,
  primary key (post_id, user_id)
);
create table user_blocks (
  user_id uuid not null references users on delete cascade,
  target_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('block','mute')),
  primary key (user_id, target_id),
  check (user_id <> target_id)
);
create table reports (
  id bigserial primary key,
  reporter_id uuid not null references users on delete cascade,
  target_type text not null check (target_type in ('post','comment')),
  target_id uuid not null,
  reason text not null check (reason in ('spoiler','abuse','spam','copyright','other')),
  detail text not null default '' check (length(detail) <= 1000),
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
