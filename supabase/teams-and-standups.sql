-- Adds team boards and the Daily Standup board. Safe to run more than once.
-- Run it once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Existing scores are kept.

alter table public.scores add column if not exists team text;
alter table public.scores add column if not exists day date; -- set for Daily Standup scores only

alter table public.scores drop constraint if exists scores_team_length;
alter table public.scores add constraint scores_team_length check (team is null or char_length(team) between 1 and 16);

create index if not exists scores_day_idx on public.scores (day, score desc);
create index if not exists scores_team_idx on public.scores (team, score desc);

-- Each team's total: the best score of its five best people, so big teams have no advantage.
create or replace view public.team_scores with (security_invoker = true) as
select team, sum(best)::integer as score, max(people)::integer as people
from (
  select team, best,
         row_number() over (partition by team order by best desc) as place,
         count(*) over (partition by team) as people
  from (
    select team, name, max(score) as best
    from public.scores
    where team is not null and day is null
    group by team, name
  ) per_person
) ranked
where place <= 5
group by team;

grant select on public.team_scores to anon;
notify pgrst, 'reload schema';
