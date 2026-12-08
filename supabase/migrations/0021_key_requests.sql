-- Unlock by approval (PRD-61). A new device asks the user's other
-- devices (no pair) or the partner of one pair for note keys. Rows hold
-- only public keys, a commitment and a payload sealed to the asking
-- device.
--
-- Commit, then reveal (D-61.3): the asking device first posts only
-- H(pubkey || nonce); the approver posts its own public key; then the
-- asking device reveals pubkey and nonce. Both screens show a code over
-- both keys and the nonce. Nobody, the server included, can pick a key
-- after seeing the other side's, so a swapped key shows other pictures.
--
-- Steps: open -> begun (approver key) -> revealed (asking key) ->
-- answered (sealed keys) -> done; denied from any open step.

create table public.key_requests (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles(id) on delete cascade,
  relationship_id uuid references public.relationships(id) on delete cascade,
  commitment bytea not null,
  device_label text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  status text not null default 'open'
    check (status in ('open', 'begun', 'revealed', 'answered', 'done', 'denied')),
  responder uuid references public.profiles(id) on delete set null,
  responder_pubkey bytea,
  device_pubkey bytea,
  device_nonce bytea,
  sealed_payload bytea
);

create index key_requests_requester_idx on public.key_requests (requester, created_at);
create index key_requests_relationship_idx on public.key_requests (relationship_id);
create index key_requests_created_idx on public.key_requests (created_at);

alter table public.key_requests enable row level security;

-- The asking user's devices see their requests; a partner sees the ones
-- scoped to an active pair they are in.
create policy "own or active pair key requests"
  on public.key_requests for select
  using (
    requester = auth.uid()
    or exists (
      select 1 from public.relationships r
      where r.id = key_requests.relationship_id and r.status = 'active'
        and (r.member_a = auth.uid() or r.member_b = auth.uid())
    )
  );

revoke all on table public.key_requests from anon, authenticated, service_role;
grant select on table public.key_requests to authenticated;
grant select, insert, update, delete on table public.key_requests to service_role;

-- Who may approve or deny: the same user for an own-device request; the
-- other member of an active pair for a pair request.
create function public.key_request_helper_ok(p_requester uuid, p_rel uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_rel is null then auth.uid() = p_requester
    else auth.uid() <> p_requester and exists (
      select 1 from public.relationships r
      where r.id = p_rel and r.status = 'active'
        and (r.member_a = auth.uid() or r.member_b = auth.uid())
    )
  end;
$$;

revoke execute on function public.key_request_helper_ok(uuid, uuid) from public, anon, authenticated;

-- Locks the asking user's requests and returns the row, or raises.
create function public.key_request_for_helper(p_id uuid)
returns public.key_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_req public.key_requests;
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  select requester into v_owner from public.key_requests where id = p_id;
  if v_owner is null then
    raise exception 'not allowed';
  end if;
  perform pg_advisory_xact_lock(hashtext('key_requests:' || v_owner::text));
  select * into v_req from public.key_requests where id = p_id for update;
  if not found
     or not coalesce(public.key_request_helper_ok(v_req.requester, v_req.relationship_id), false) then
    raise exception 'not allowed';
  end if;
  return v_req;
end;
$$;

revoke execute on function public.key_request_for_helper(uuid) from public, anon, authenticated;

create function public.create_key_request(p_rel uuid, p_commitment bytea, p_label text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.vault_caller();
  v_partner uuid;
  v_id uuid;
begin
  if p_commitment is null or octet_length(p_commitment) <> 32 then
    raise exception 'invalid key';
  end if;
  if p_label is null or p_label !~ '^[A-Za-z0-9 ._()/+-]{1,40}$' then
    raise exception 'invalid label';
  end if;
  if p_rel is not null then
    select case when r.member_a = v_user then r.member_b else r.member_a end
      into v_partner
    from public.relationships r
    where r.id = p_rel and r.status = 'active'
      and (r.member_a = v_user or r.member_b = v_user);
    if v_partner is null then
      raise exception 'not a member';
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('key_requests:' || v_user::text));
  delete from public.key_requests where created_at < now() - interval '1 day';
  if (select count(*) from public.key_requests
      where requester = v_user and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'too many requests';
  end if;
  if (select count(*) from public.key_requests
      where requester = v_user and expires_at > now()
        and status in ('open', 'begun', 'revealed', 'answered')) >= 3 then
    raise exception 'too many requests';
  end if;
  insert into public.key_requests (requester, relationship_id, commitment, device_label)
  values (v_user, p_rel, p_commitment, p_label)
  returning id into v_id;
  -- One push per pair per 15 minutes, after the row exists.
  if v_partner is not null and not exists (
    select 1 from public.key_requests
    where requester = v_user and relationship_id = p_rel and id <> v_id
      and created_at > now() - interval '15 minutes'
  ) then
    perform public.push_event(v_partner, 'unlock_help', p_rel);
  end if;
  return v_id;
end;
$$;

-- Approver step 1: post its public key. Refused while the same scope has
-- more than one live request, so the approver can't pick the wrong one
-- (D-61.2).
create function public.begin_key_request(p_id uuid, p_pubkey bytea)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.key_requests;
begin
  if p_pubkey is null or octet_length(p_pubkey) <> 65 then
    raise exception 'invalid key';
  end if;
  v_req := public.key_request_for_helper(p_id);
  if v_req.status <> 'open' or v_req.expires_at <= now() then
    raise exception 'request closed';
  end if;
  if (select count(*) from public.key_requests
      where requester = v_req.requester
        and relationship_id is not distinct from v_req.relationship_id
        and status in ('open', 'begun', 'revealed') and expires_at > now()) > 1 then
    raise exception 'several requests';
  end if;
  update public.key_requests
  set status = 'begun', responder = auth.uid(), responder_pubkey = p_pubkey
  where id = p_id;
end;
$$;

-- Asking device: reveal the key and nonce behind the commitment.
create function public.reveal_key_request(p_id uuid, p_pubkey bytea, p_nonce bytea)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_pubkey is null or octet_length(p_pubkey) <> 65
     or p_nonce is null or octet_length(p_nonce) <> 16 then
    raise exception 'invalid key';
  end if;
  update public.key_requests
  set status = 'revealed', device_pubkey = p_pubkey, device_nonce = p_nonce
  where id = p_id and requester = auth.uid() and status = 'begun'
    and expires_at > now() and commitment = sha256(p_pubkey || p_nonce);
  if not found then
    raise exception 'request closed';
  end if;
end;
$$;

-- Approver step 2: after "They match", the sealed keys.
create function public.answer_key_request(p_id uuid, p_sealed bytea)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.key_requests;
begin
  if p_sealed is null or octet_length(p_sealed) not between 29 and 16384 then
    raise exception 'invalid payload';
  end if;
  v_req := public.key_request_for_helper(p_id);
  if v_req.status <> 'revealed' or v_req.expires_at <= now()
     or v_req.responder is distinct from auth.uid() then
    raise exception 'request closed';
  end if;
  update public.key_requests set status = 'answered', sealed_payload = p_sealed where id = p_id;
end;
$$;

create function public.deny_key_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.key_requests;
begin
  v_req := public.key_request_for_helper(p_id);
  if v_req.status in ('open', 'begun', 'revealed') then
    update public.key_requests
    set status = 'denied', responder_pubkey = null, device_pubkey = null, device_nonce = null
    where id = p_id;
  end if;
end;
$$;

-- The asking device is done (keys stored, or it gave up): keys and the
-- sealed payload are dropped; the row stays a day for the rate limit.
create function public.finish_key_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.key_requests
  set status = case when status = 'denied' then 'denied' else 'done' end,
      responder_pubkey = null, device_pubkey = null, device_nonce = null, sealed_payload = null
  where id = p_id and requester = auth.uid();
  if not found then
    raise exception 'not allowed';
  end if;
end;
$$;

revoke execute on function public.create_key_request(uuid, bytea, text) from public, anon;
grant execute on function public.create_key_request(uuid, bytea, text) to authenticated;
revoke execute on function public.begin_key_request(uuid, bytea) from public, anon;
grant execute on function public.begin_key_request(uuid, bytea) to authenticated;
revoke execute on function public.reveal_key_request(uuid, bytea, bytea) from public, anon;
grant execute on function public.reveal_key_request(uuid, bytea, bytea) to authenticated;
revoke execute on function public.answer_key_request(uuid, bytea) from public, anon;
grant execute on function public.answer_key_request(uuid, bytea) to authenticated;
revoke execute on function public.deny_key_request(uuid) from public, anon;
grant execute on function public.deny_key_request(uuid) to authenticated;
revoke execute on function public.finish_key_request(uuid) from public, anon;
grant execute on function public.finish_key_request(uuid) to authenticated;
