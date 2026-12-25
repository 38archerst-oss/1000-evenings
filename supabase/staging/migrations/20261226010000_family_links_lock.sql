-- Security fix (26 Dec 2026): the owner of a family link could edit it directly and attach any account as the viewer
-- (viewer_id, status 'accepted') without that person entering the code. The profiles policy would then let the owner
-- read that person's profile. From now on, someone signed in can only change what is shared, or stop sharing.
-- Accepting still works: accept_family_invite runs as the function owner, not as the signed-in user.
create or replace function public.family_links_guard()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.owner_id is distinct from old.owner_id or new.viewer_id is distinct from old.viewer_id
       or new.invite_code is distinct from old.invite_code or new.created_at is distinct from old.created_at
       or new.accepted_at is distinct from old.accepted_at then
      raise exception 'Only what is shared can be changed on a family link.' using errcode = 'insufficient_privilege';
    end if;
    if new.status is distinct from old.status and new.status <> 'revoked' then
      raise exception 'A family link can only be stopped here; the other person accepts it with the code.' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists family_links_guard on public.family_links;
create trigger family_links_guard before update on public.family_links
  for each row execute function public.family_links_guard();
