-- Scoped to the new theory-review bucket; existing namespaces are unchanged.
create policy theory_review_1203_private_namespace on storage.objects
as restrictive for all to anon, authenticated
using (bucket_id <> 'theory-review-1203')
with check (bucket_id <> 'theory-review-1203');
