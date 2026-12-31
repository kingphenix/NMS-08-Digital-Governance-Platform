-- Add optional image URL to admin broadcast emails (for databases that ran 012 before this column existed)
alter table email_campaigns add column if not exists image_url text;
