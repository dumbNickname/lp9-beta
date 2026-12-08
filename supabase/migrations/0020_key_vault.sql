-- Passkey key vault (PRD-60). Only locked blobs live here: each passkey's
-- wrap of the account's vault key, and the vault key's wrap of each pair
-- key. Keys and PRF outputs never reach the server. Signed-in (not
-- anonymous) users only; rows are the caller's own; writes via RPCs.

create table public.vault_passkeys (
  user_id uuid not null references public.profiles(id) on delete cascade,
  credential_id text not null,
  prf_salt bytea not null,
  wrapped_vault_key bytea not null,
  label text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  primary key (user_id, credential_id)
);

create table public.vault_pair_keys (
  user_id uuid not null references public.profiles(id) on delete cascade,
  relationship_id uuid not null references public.relationships(id) on delete cascade,
  wrapped_pair_key bytea not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, relationship_id)
);

create index vault_pair_keys_relationship_idx on public.vault_pair_keys (relationship_id);

alter table public.vault_passkeys enable row level security;
alter table public.vault_pair_keys enable row level security;

create policy "own vault passkeys"
  on public.vault_passkeys for select
  using (user_id = auth.uid());

create policy "own vault pair keys"
  on public.vault_pair_keys for select
  using (user_id = auth.uid());

revoke all on table public.vault_passkeys, public.vault_pair_keys
from anon, authenticated, service_role;
grant select on table public.vault_passkeys, public.vault_pair_keys to authenticated;
grant select, insert, update, delete on table public.vault_passkeys, public.vault_pair_keys
to service_role;

-- Caller id for vault RPCs: signed in and not anonymous (helper).
create function public.vault_caller()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true) then
    raise exception 'sign in first';
  end if;
  return auth.uid();
end;
$$;

revoke execute on function public.vault_caller() from public, anon, authenticated;

create function public.vault_add_passkey(
  p_credential_id text,
  p_prf_salt bytea,
  p_wrapped_vault_key bytea,
  p_label text,
  p_first boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.vault_caller();
begin
  if p_credential_id is null or p_credential_id !~ '^[A-Za-z0-9_-]{16,1400}$' then
    raise exception 'invalid credential';
  end if;
  if p_prf_salt is null or octet_length(p_prf_salt) <> 32 then
    raise exception 'invalid salt';
  end if;
  if p_wrapped_vault_key is null or octet_length(p_wrapped_vault_key) <> 60 then
    raise exception 'invalid wrap';
  end if;
  if p_label is null or char_length(btrim(p_label)) not between 1 and 60
     or p_label ~ '[[:cntrl:]]' then
    raise exception 'invalid label';
  end if;
  -- One add at a time per user: keeps the cap exact, and two devices
  -- can't both start a vault (each with its own vault key).
  perform pg_advisory_xact_lock(hashtext('vault:' || v_user::text));
  if p_first and exists (select 1 from public.vault_passkeys where user_id = v_user) then
    raise exception 'vault exists';
  end if;
  if (select count(*) from public.vault_passkeys where user_id = v_user) >= 10 then
    raise exception 'too many passkeys';
  end if;
  insert into public.vault_passkeys (user_id, credential_id, prf_salt, wrapped_vault_key, label)
  values (v_user, p_credential_id, p_prf_salt, p_wrapped_vault_key, btrim(p_label));
end;
$$;

create function public.vault_touch_passkey(p_credential_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.vault_caller();
begin
  update public.vault_passkeys
  set last_used_at = now()
  where user_id = v_user and credential_id = p_credential_id;
  if not found then
    raise exception 'unknown passkey';
  end if;
end;
$$;

-- Insert only: a pair key never changes, so a stored wrap is never
-- replaced (a buggy or stale device can't overwrite a good one).
create function public.vault_put_pair_key(p_rel_id uuid, p_wrapped_pair_key bytea)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.vault_caller();
begin
  if p_wrapped_pair_key is null or octet_length(p_wrapped_pair_key) <> 60 then
    raise exception 'invalid wrap';
  end if;
  if not exists (
    select 1 from public.relationships r
    where r.id = p_rel_id and r.status = 'active'
      and (r.member_a = v_user or r.member_b = v_user)
  ) then
    raise exception 'not a member';
  end if;
  insert into public.vault_pair_keys (user_id, relationship_id, wrapped_pair_key)
  values (v_user, p_rel_id, p_wrapped_pair_key)
  on conflict (user_id, relationship_id) do nothing;
end;
$$;

revoke execute on function public.vault_add_passkey(text, bytea, bytea, text, boolean) from public, anon;
grant execute on function public.vault_add_passkey(text, bytea, bytea, text, boolean) to authenticated;
revoke execute on function public.vault_touch_passkey(text) from public, anon;
grant execute on function public.vault_touch_passkey(text) to authenticated;
revoke execute on function public.vault_put_pair_key(uuid, bytea) from public, anon;
grant execute on function public.vault_put_pair_key(uuid, bytea) to authenticated;
