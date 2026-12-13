create table cases (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents (id) on delete cascade,
  number int not null,
  title text not null,
  category text not null,
  surgical boolean not null default false,
  auto_category boolean not null default false,
  page_start int not null,
  page_end int not null,
  unique (document_id, number)
);

create index cases_category_idx on cases (category);

alter table cases enable row level security;
create policy "anon access" on cases for all to anon using (true) with check (true);

drop function if exists search_chunks(text, text, int);

create function search_chunks(
  p_q text,
  p_doc text default null,
  p_k int default 5,
  p_from int default null,
  p_to int default null
)
returns table (chunk_id text, doc_name text, chunk_page int, chunk_body text)
language sql
stable
as $$
  select c.id, d.name, c.page, c.body
  from document_chunks c
  join documents d on d.id = c.document_id
  where c.fts @@ to_tsquery('simple', p_q)
    and (p_doc is null or d.name = p_doc)
    and (p_from is null or c.page >= p_from)
    and (p_to is null or c.page <= p_to)
  order by ts_rank(c.fts, to_tsquery('simple', p_q)) desc
  limit p_k
$$;
