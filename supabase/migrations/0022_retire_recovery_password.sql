-- Retire the per-pair recovery password (PRD-62, D-62.1). Note keys
-- now follow a signed-in user by passkey vault (0020) or approval
-- (0021). Removed completely, no migration path: the RPC goes and the
-- wrapped blobs are dropped with their columns.

drop function if exists public.set_recovery_password(uuid, bytea, bytea, int, text);

alter table public.relationships
  drop column if exists wrapped_key_blob,
  drop column if exists wrap_salt,
  drop column if exists wrap_iterations,
  drop column if exists wrap_algo;
