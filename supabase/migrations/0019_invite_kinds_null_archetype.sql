-- A null archetype slipped past the kinds check (NULL = ANY is NULL)
-- and failed later on a NOT NULL insert with a table-level error.

create or replace function public.create_pair_invite(p_archetype text, p_kinds text[])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if p_archetype is null or p_kinds is null or cardinality(p_kinds) not between 1 and 3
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
