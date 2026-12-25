-- Markers follow the dataset until an administrator moves them.
alter table map_placements add column edited boolean not null default false;
