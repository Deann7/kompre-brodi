create table documents (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  filename text not null,
  hash text not null unique,
  pages int not null,
  review_pages int[] not null default '{}',
  storage_path text,
  created_at timestamptz not null default now()
);

create table document_chunks (
  id text primary key,
  document_id uuid not null references documents (id) on delete cascade,
  page int not null,
  body text not null,
  fts tsvector generated always as (to_tsvector('simple', body)) stored
);

create index document_chunks_fts_idx on document_chunks using gin (fts);
create index document_chunks_doc_page_idx on document_chunks (document_id, page);

create table page_marks (
  document_id uuid not null references documents (id) on delete cascade,
  page int not null,
  bookmarked boolean not null default false,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (document_id, page)
);

create table exam_sessions (
  id uuid primary key,
  topic text not null,
  source text not null,
  overall int,
  config jsonb not null,
  messages jsonb not null,
  evaluation jsonb,
  created_at timestamptz not null default now()
);

create index exam_sessions_created_idx on exam_sessions (created_at desc);

alter table documents enable row level security;
alter table document_chunks enable row level security;
alter table page_marks enable row level security;
alter table exam_sessions enable row level security;

create function search_chunks(p_q text, p_doc text default null, p_k int default 5)
returns table (chunk_id text, doc_name text, chunk_page int, chunk_body text)
language sql
stable
as $$
  select c.id, d.name, c.page, c.body
  from document_chunks c
  join documents d on d.id = c.document_id
  where c.fts @@ to_tsquery('simple', p_q)
    and (p_doc is null or d.name = p_doc)
  order by ts_rank(c.fts, to_tsquery('simple', p_q)) desc
  limit p_k
$$;

insert into storage.buckets (id, name, public)
values ('materials', 'materials', false)
on conflict (id) do nothing;
