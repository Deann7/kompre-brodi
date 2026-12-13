create policy "anon access" on documents for all to anon using (true) with check (true);
create policy "anon access" on document_chunks for all to anon using (true) with check (true);
create policy "anon access" on page_marks for all to anon using (true) with check (true);
create policy "anon access" on exam_sessions for all to anon using (true) with check (true);

create policy "anon read materials" on storage.objects
  for select to anon using (bucket_id = 'materials');
create policy "anon upload materials" on storage.objects
  for insert to anon with check (bucket_id = 'materials');
create policy "anon update materials" on storage.objects
  for update to anon using (bucket_id = 'materials') with check (bucket_id = 'materials');
