-- Online-Bestenliste für Rep Beat (Supabase). Jeder darf lesen und eintragen, niemand ändern oder löschen.
create table public.scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  player text not null check (char_length(player) between 1 and 16),
  song text not null check (char_length(song) between 1 and 80),
  mode text not null check (mode in ('squat','push','jack','box','knee')),
  level int not null check (level between 1 and 4),
  points int not null check (points between 1 and 20000000),
  acc numeric(4,1) not null check (acc between 0 and 100),
  rank text not null check (rank in ('SS','S','A','B','C','D')),
  combo int not null check (combo between 0 and 5000),
  mods text not null default '' check (char_length(mods) <= 30)
);
create index scores_top on public.scores (mode, level, song, points desc);
alter table public.scores enable row level security;
create policy "lesen" on public.scores for select to anon using (true);
create policy "eintragen" on public.scores for insert to anon with check (true);
revoke all on public.scores from anon;
grant select on public.scores to anon;
grant insert (player, song, mode, level, points, acc, rank, combo, mods) on public.scores to anon;
