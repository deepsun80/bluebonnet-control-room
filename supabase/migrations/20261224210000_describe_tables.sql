-- Plain-words descriptions, kept in the database so the Data page can read them.
-- Changes no data and no access. First line: what one row is. Second: why it exists.

comment on table public.documents is E'One invoice file\nSpots the same file arriving twice';
comment on column public.documents.file_name is 'File name';
comment on column public.documents.sha256 is 'Fingerprint of the file';
comment on column public.documents.status is 'Where the file ended up';

comment on table public.runs is E'One attempt to make a bill\nRecords what was proposed and who approved it';
comment on column public.runs.proposed_bill is 'Proposed bill';
comment on column public.runs.approved_by is 'Who approved it';
comment on column public.runs.qbo_bill_id is 'QuickBooks bill number';

comment on table public.run_steps is E'One step of an attempt\nWhat the run screen is drawn from';
comment on column public.run_steps.state is 'How the step ended';
comment on column public.run_steps.output_summary is 'What the step produced';
comment on column public.run_steps.cost_usd is 'What it cost';
