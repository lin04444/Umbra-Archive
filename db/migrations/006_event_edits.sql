-- Timeline details follow the dataset until an administrator edits them.
alter table event_details add column edited boolean not null default false;
