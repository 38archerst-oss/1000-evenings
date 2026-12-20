-- Applied to project bjypiujskbndmioajjcz (1000-evenings, Sydney) on 20 Dec 2026.
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  first_name text check (first_name is null or char_length(first_name) <= 60),
  situation text check (situation is null or situation in ('type2', 'prediabetes', 'family', 'cooking_for_someone', 'curious')),
  cuisine text check (cuisine is null or char_length(cuisine) <= 60),
  vegetarian boolean,
  source text check (source is null or char_length(source) <= 100),
  consent boolean not null check (consent = true)
);

create unique index waitlist_email_unique on public.waitlist (lower(email));

alter table public.waitlist enable row level security;

-- Visitors can join the list but can never read it back.
revoke all on public.waitlist from anon, authenticated;
grant insert (email, first_name, situation, cuisine, vegetarian, source, consent) on public.waitlist to anon;

create policy "Anyone can join the waitlist"
  on public.waitlist for insert to anon
  with check (consent = true);

comment on table public.waitlist is 'Landing page sign-ups for 1000 Evenings. Insert-only for the public; read only from the dashboard or service role.';
