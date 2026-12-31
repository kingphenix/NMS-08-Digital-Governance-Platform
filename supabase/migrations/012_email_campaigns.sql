-- Admin broadcast emails: one row per email campaign (send now or scheduled)
create table if not exists email_campaigns (
  id uuid primary key,
  subject text not null,
  title text not null,
  body text not null,
  image_url text,
  status text not null default 'scheduled', -- scheduled | sending | sent | failed | cancelled
  scheduled_for timestamptz,
  batch_size integer not null default 25,
  recipients_total integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  cursor_index integer not null default 0,
  last_error text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

create index if not exists email_campaigns_status_idx on email_campaigns (status, scheduled_for);

alter table email_campaigns enable row level security;
