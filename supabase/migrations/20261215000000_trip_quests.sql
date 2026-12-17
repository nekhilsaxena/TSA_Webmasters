-- add team challenges and let students make exhibits
-- keep new students off the board until they say yes
-- a low rank can feel rough so showing up is their call
alter table public.visitors alter column show_on_board set default false;

-- each exhibit gets a title, a question, a quick explanation and a quiz question
alter table public.exhibits drop constraint if exists exhibits_data_size;
alter table public.exhibits add constraint exhibits_data_size check (octet_length(data::text) <= 4000);
