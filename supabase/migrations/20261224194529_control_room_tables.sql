-- Sprint 1: three tables and one private file bucket.
--
-- Access rule: only the server (service_role, via the secret key) can read or write.
-- The browser roles (anon, authenticated) get nothing here. Row Level Security is on
-- with no policies, so they stay locked out even if a grant is added by mistake.

-- One row per distinct file.
create table public.documents (
  id         uuid primary key default gen_random_uuid(),
  file_name  text not null,
  file_path  text not null,
  sha256     text not null unique check (sha256 ~ '^[0-9a-f]{64}$'),
  status     text not null default 'uploaded'
             check (status in ('uploaded', 'blocked', 'rejected', 'billed')),
  created_at timestamptz not null default now()
);

-- One row per attempt to turn a document into a bill.
create table public.runs (
  id              uuid primary key default gen_random_uuid(),
  document_id     uuid not null references public.documents (id),
  workflow_run_id text,
  status          text not null default 'running'
                  check (status in ('running', 'awaiting_approval', 'rejected',
                                    'blocked', 'writing', 'written', 'failed')),
  invoice_number  text,
  proposed_bill   jsonb,
  approved_by     text,
  approved_at     timestamptz,
  qbo_bill_id     text,
  created_at      timestamptz not null default now(),

  -- A run cannot reach the ledger write without a recorded approval.
  constraint write_needs_approval check (
    status not in ('writing', 'written')
    or (approved_by is not null and approved_at is not null and invoice_number is not null)
  ),
  constraint written_has_bill check (status <> 'written' or qbo_bill_id is not null)
);

-- Duplicate guard: only one run per document and invoice number can be writing
-- or written. The Act step must set 'writing' before it calls QuickBooks.
create unique index one_bill_per_invoice
  on public.runs (document_id, invoice_number)
  where status in ('writing', 'written');

-- One row per step of a run. The run screen is drawn from these.
create table public.run_steps (
  id             bigint generated always as identity primary key,
  run_id         uuid not null references public.runs (id),
  step           text not null
                 check (step in ('extract', 'guardrails', 'propose', 'approve', 'act')),
  state          text not null default 'waiting'
                 check (state in ('waiting', 'running', 'passed', 'blocked',
                                  'needs_approval', 'failed')),
  input_summary  jsonb,
  output_summary jsonb,
  input_tokens   integer,
  output_tokens  integer,
  cost_usd       numeric(10, 6),
  started_at     timestamptz,
  ended_at       timestamptz,
  unique (run_id, step)
);

alter table public.documents enable row level security;
alter table public.runs      enable row level security;
alter table public.run_steps enable row level security;

revoke all on public.documents, public.runs, public.run_steps from anon, authenticated;

-- No delete: the app never removes history.
revoke all on public.documents, public.runs, public.run_steps from service_role;
grant select, insert, update on public.documents, public.runs, public.run_steps to service_role;

-- Private bucket for the invoice PDFs. PDF only, 2 MB at most.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 2097152, array['application/pdf']);
