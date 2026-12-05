-- Relationship kinds: a pair can be more than one kind (e.g. long-term
-- and close friends). `archetype` stays the first pick; `kinds` is the
-- full, editable set. Empty means "just the archetype" (rows created by
-- redeem_pair_code before the inviter's device syncs its picks).

alter table public.relationships
  add column kinds text[] not null default '{}'
    check (kinds <@ array['getting_to_know', 'established_couple', 'close_friends']::text[]);

update public.relationships set kinds = array[archetype] where kinds = '{}';

alter table public.pairing_invites
  add column kinds text[] not null default '{}'
    check (kinds <@ array['getting_to_know', 'established_couple', 'close_friends']::text[]);

-- Inviter picks one or more kinds; the first is the archetype. The
-- one-argument version stays for clients built before this migration.
create or replace function public.create_pair_invite(p_archetype text, p_kinds text[])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if p_kinds is null or cardinality(p_kinds) not between 1 and 3
     or not (p_kinds <@ array['getting_to_know', 'established_couple', 'close_friends']::text[])
     or not (p_archetype = any(p_kinds)) then
    raise exception 'invalid kinds';
  end if;
  v_code := public.create_pair_invite(p_archetype);
  update public.pairing_invites
  set kinds = (select array_agg(distinct k order by k) from unnest(p_kinds) as k)
  where code = v_code and created_by = auth.uid();
  return v_code;
end;
$$;

revoke execute on function public.create_pair_invite(text, text[]) from public, anon;
grant execute on function public.create_pair_invite(text, text[]) to authenticated;

-- Redeem copies the invite's kinds onto the new pair.
create or replace function public.redeem_pair_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.pairing_invites%rowtype;
  v_rel_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  -- Lock the invite row to make single-use race-safe.
  select * into v_invite
  from public.pairing_invites
  where code = p_code
  for update;

  if not found then
    raise exception 'invalid code';
  end if;

  if v_invite.consumed_at is not null then
    raise exception 'code already used';
  end if;

  if v_invite.expires_at < now() then
    raise exception 'code expired';
  end if;

  if v_invite.created_by = auth.uid() then
    raise exception 'cannot pair with yourself';
  end if;

  -- Guard against an existing relationship for this pair.
  if exists (
    select 1 from public.relationships
    where least(member_a, member_b) = least(v_invite.created_by, auth.uid())
      and greatest(member_a, member_b) = greatest(v_invite.created_by, auth.uid())
  ) then
    raise exception 'relationship already exists';
  end if;

  insert into public.relationships (member_a, member_b, archetype, kinds, paired_at)
  values (
    v_invite.created_by, auth.uid(), v_invite.archetype,
    case when v_invite.kinds = '{}' then array[v_invite.archetype] else v_invite.kinds end,
    now()
  )
  returning id into v_rel_id;

  update public.pairing_invites
  set consumed_at = now()
  where id = v_invite.id;

  return v_rel_id;
end;
$$;

-- Either member sets the kinds; the first one also becomes the archetype
-- (it picks the default wish-idea set).
create or replace function public.set_relationship_kinds(p_rel_id uuid, p_kinds text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kinds text[];
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if not public.is_relationship_member(p_rel_id) then
    raise exception 'not a member';
  end if;
  if p_kinds is null or cardinality(p_kinds) not between 1 and 3
     or not (p_kinds <@ array['getting_to_know', 'established_couple', 'close_friends']::text[]) then
    raise exception 'invalid kinds';
  end if;

  select array_agg(distinct k order by k) into v_kinds from unnest(p_kinds) as k;

  update public.relationships
  set kinds = v_kinds,
      archetype = p_kinds[1]
  where id = p_rel_id;
end;
$$;

revoke execute on function public.set_relationship_kinds(uuid, text[]) from public, anon;
grant execute on function public.set_relationship_kinds(uuid, text[]) to authenticated;
