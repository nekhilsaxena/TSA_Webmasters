-- Team quests and student exhibits.
-- The class board becomes opt-in: a new student is hidden until they choose to show their nickname.
-- (Public rankings can discourage low scorers, so nobody is ranked by default.)
alter table public.visitors alter column show_on_board set default false;

-- Student exhibits are small: a title, a question, a short explanation and one quiz question.
alter table public.exhibits drop constraint if exists exhibits_data_size;
alter table public.exhibits add constraint exhibits_data_size check (octet_length(data::text) <= 4000);
