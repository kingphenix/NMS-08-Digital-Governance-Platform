-- Add optional document attachments to admin broadcast emails
alter table email_campaigns add column if not exists attachments jsonb default '[]'::jsonb;
