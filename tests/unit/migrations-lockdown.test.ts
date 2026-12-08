import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Static guard for PRD-54: relationships have no write policy (writes only
// via definer RPCs), and internal helpers are not callable via the API.
// Migrations apply in name order, so the final state is what the last
// statement touching an object says.

const dir = resolve(dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");
const all = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(resolve(dir, f), "utf8").toLowerCase().replace(/\s+/g, " "))
  .join("\n");

describe("PRD-54: relationship writes locked", () => {
  it("no surviving update/insert/delete policy on relationships", () => {
    const created = [...all.matchAll(/create policy "([^"]+)" on public\.relationships for (update|insert|delete|all)/g)];
    for (const [, name] of created) {
      const dropAt = all.lastIndexOf(`drop policy if exists "${name}" on public.relationships`);
      const createAt = all.lastIndexOf(`create policy "${name}" on public.relationships`);
      expect(dropAt, `policy "${name}" must be dropped`).toBeGreaterThan(createAt);
    }
  });

  it.each([
    "gen_pair_code()",
    "handle_new_user()",
    "check_point_comment(bytea, bytea)",
    "coupon_opt(text)",
    "check_coupon_fields(text, text, text, text, int)",
    "check_claim_note(text)",
  ])("helper %s is revoked from public, anon, authenticated", (fn) => {
    expect(all).toContain(`revoke execute on function public.${fn} from public, anon, authenticated`);
  });

  it("is_relationship_member: anon revoked, authenticated kept (RLS needs it)", () => {
    expect(all).toContain("revoke execute on function public.is_relationship_member(uuid) from public, anon");
    expect(all).toContain("grant execute on function public.is_relationship_member(uuid) to authenticated");
  });
});

describe("every security definer function is locked from anon", () => {
  const defined = [...new Set([...all.matchAll(/create or replace function public\.(\w+)\s*\(/g)].map((m) => m[1] ?? ""))];
  const triggers = new Set(["handle_new_user", "on_point_push", "on_coupon_push", "on_claim_push"]);
  it.each(defined.filter((n) => !triggers.has(n)))("%s is not executable by anon", (name) => {
    const helperRevoke = new RegExp(`revoke execute on function public\\.${name}\\([^)]*\\) from public, anon`);
    const rpcList = new RegExp(`'public\\.${name}\\([^)]*\\)'`);
    expect(helperRevoke.test(all) || rpcList.test(all), `${name} needs a revoke from public, anon`).toBe(true);
  });
  it("default privileges drop EXECUTE for public and anon", () => {
    expect(all).toContain("alter default privileges in schema public revoke execute on functions from public, anon");
  });
});

describe("security follow-ups (0012)", () => {
  it("pairing invites are not directly insertable", () => {
    expect(all).toContain('drop policy if exists "creator insert invite" on public.pairing_invites');
  });
  it("profiles: only display_name, locale, theme are updatable", () => {
    expect(all).toContain("revoke update on public.profiles from anon, authenticated");
    expect(all).toContain("grant update (display_name, locale, theme) on public.profiles to authenticated");
  });
  it("push endpoints limited to browser push services", () => {
    const re = /(googleapis\\\.com|mozilla\\\.com|push\\\.apple\\\.com|notify\\\.windows\\\.com)/;
    const sql = all.slice(all.lastIndexOf("create or replace function public.save_push_subscription"));
    expect(re.test(sql)).toBe(true);
    for (const ok of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ]) expect(/^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|mozilla\.com|push\.apple\.com|notify\.windows\.com)\//.test(ok)).toBe(true);
    expect(/^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|mozilla\.com|push\.apple\.com|notify\.windows\.com)\//.test("https://evil.example/googleapis.com/")).toBe(false);
  });
});

// Supabase stops auto-granting new public tables to the Data API roles
// (2026-10-30): every table needs its grants written in a migration.
describe("explicit table grants (0016)", () => {
  const stmts = all.split(";").map((s) => s.trim());
  const tables = [...all.matchAll(/create table public\.(\w+)/g)].map((m) => m[1] ?? "");
  const grantsTo = (role: string) =>
    stmts.filter((s) => s.startsWith("grant ") && / on (table )?public\./.test(s) && s.endsWith(` to ${role}`));
  const listed = (t: string, ss: string[]) => ss.some((s) => new RegExp(`public\\.${t}\\b`).test(s));

  it("default privileges no longer expose future tables or sequences", () => {
    expect(all).toContain("alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role");
    expect(all).toContain("alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role");
  });
  it.each(tables)("%s: implicit grants revoked, service_role granted after creation", (t) => {
    const createdAt = all.indexOf(`create table public.${t} `);
    const after = all.slice(createdAt).split(";").map((s) => s.trim());
    expect(after.some((s) => s.startsWith("revoke all on table") && new RegExp(`public\\.${t}\\b`).test(s) && s.endsWith("from anon, authenticated, service_role"))).toBe(true);
    expect(listed(t, after.filter((s) => s.startsWith("grant ") && s.endsWith(" to service_role")))).toBe(true);
  });
  it("anon gets no table grants", () => {
    expect(grantsTo("anon")).toEqual([]);
  });
  it("push_state stays service-role only", () => {
    expect(listed("push_state", grantsTo("authenticated"))).toBe(false);
  });
});

describe("security audit follow-ups (0017)", () => {
  it("set_recovery_password validates blob, salt, iterations and algo", () => {
    const at = all.lastIndexOf("create or replace function public.set_recovery_password(");
    const fn = all.slice(at, all.indexOf("$$;", at));
    expect(fn).toContain("octet_length(p_wrapped_blob) not between 28 and 256");
    expect(fn).toContain("octet_length(p_salt) not between 16 and 64");
    expect(fn).toContain("p_iterations not between 100000 and 5000000");
    expect(fn).toContain("p_algo is distinct from 'pbkdf2-sha256'");
  });
  it("future functions get no PUBLIC execute (global default, not per schema)", () => {
    expect(all).toContain("alter default privileges for role postgres revoke execute on functions from public;");
  });
});

describe("push fixes (0014)", () => {
  const lastDef = (name: string) => {
    const at = all.lastIndexOf(`create or replace function public.${name}(`);
    return all.slice(at, all.indexOf("$$;", at));
  };
  it("hearts push on every heart, no throttle, never fails the insert (0015)", () => {
    const fn = lastDef("on_point_push");
    expect(fn).toContain("perform public.push_event(new.receiver_id, 'hearts', new.relationship_id)");
    expect(fn).not.toContain("interval");
    expect(fn).not.toContain("push_state");
    expect(fn).toContain("exception when others then return new;");
  });
  it("push_ready checks device and both vault secrets, and is a locked helper", () => {
    const fn = lastDef("push_ready");
    expect(fn).toContain("public.push_subscriptions where user_id = p_user");
    expect(fn).toContain("'push_webhook_url'");
    expect(fn).toContain("'push_webhook_secret'");
    expect(all).toContain("revoke execute on function public.push_ready(uuid) from public, anon, authenticated");
  });
  it("send_test_push targets only the caller, throttled to 30s, authenticated only", () => {
    const fn = lastDef("send_test_push");
    expect(fn).toContain("v_uid uuid := auth.uid()");
    expect(fn).toContain("'user_id', v_uid, 'kind', 'test'");
    expect(fn).toContain("interval '30 seconds'");
    expect(all).toContain("grant execute on function public.send_test_push() to authenticated");
    expect(all).toContain("grant execute on function public.test_push_result() to authenticated");
  });
});

describe("passkey key vault (0020, PRD-60)", () => {
  const fnBody = (name: string) => {
    const at = all.lastIndexOf(`create function public.${name}(`);
    return all.slice(at, all.indexOf("$$;", at));
  };
  it("vault tables: select own rows only, no write policies", () => {
    for (const t of ["vault_passkeys", "vault_pair_keys"]) {
      expect(all).toContain(`alter table public.${t} enable row level security`);
      expect(all).not.toMatch(new RegExp(`on public\\.${t} for (insert|update|delete|all)`));
    }
    expect(all).toContain("grant select on table public.vault_passkeys, public.vault_pair_keys to authenticated");
  });
  it("every vault RPC goes through the signed-in, non-anonymous caller check", () => {
    const caller = fnBody("vault_caller");
    expect(caller).toContain("coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true)");
    expect(all).toContain("revoke execute on function public.vault_caller() from public, anon, authenticated");
    for (const fn of ["vault_add_passkey", "vault_touch_passkey", "vault_put_pair_key"]) {
      expect(fnBody(fn)).toContain("v_user uuid := public.vault_caller()");
      expect(fnBody(fn)).toContain("security definer set search_path = ''");
    }
  });
  it("size guards and membership check before writes", () => {
    const add = fnBody("vault_add_passkey");
    expect(add).toContain("octet_length(p_prf_salt) <> 32");
    expect(add).toContain("octet_length(p_wrapped_vault_key) <> 60");
    expect(add).toContain("char_length(btrim(p_label)) not between 1 and 60");
    expect(add.indexOf("raise exception 'invalid label'")).toBeLessThan(add.indexOf("insert into"));
    const put = fnBody("vault_put_pair_key");
    expect(put).toContain("octet_length(p_wrapped_pair_key) <> 60");
    expect(put).toContain("r.member_a = v_user or r.member_b = v_user");
    expect(put).toContain("on conflict (user_id, relationship_id) do nothing");
    expect(put).toContain("r.status = 'active'");
    expect(add).toContain("pg_advisory_xact_lock(hashtext('vault:' || v_user::text))");
    expect(add.indexOf("pg_advisory_xact_lock")).toBeLessThan(add.indexOf("raise exception 'vault exists'"));
    expect(add.indexOf("raise exception 'vault exists'")).toBeLessThan(add.indexOf("too many passkeys"));
  });
  it("vault RPC grants: authenticated only, tables not exposed to anon", () => {
    for (const sig of ["vault_add_passkey(text, bytea, bytea, text, boolean)", "vault_touch_passkey(text)", "vault_put_pair_key(uuid, bytea)"]) {
      expect(all).toContain(`revoke execute on function public.${sig} from public, anon`);
      expect(all).toContain(`grant execute on function public.${sig} to authenticated`);
    }
    expect(all).not.toMatch(/grant [^;]* on table [^;]*public\.vault_\w+[^;]* to [^;]*anon/);
  });
});

describe("unlock by approval (0021, PRD-61)", () => {
  const fnBody = (name: string) => {
    const at = all.lastIndexOf(`create function public.${name}(`);
    return all.slice(at, all.indexOf("$$;", at));
  };
  it("key_requests: RLS on, select only, no write policies, anon gets nothing", () => {
    expect(all).toContain("alter table public.key_requests enable row level security");
    expect(all).not.toMatch(/on public\.key_requests for (insert|update|delete|all)/);
    expect(all).toContain("grant select on table public.key_requests to authenticated");
    expect(all).not.toMatch(/grant [^;]* on table public\.key_requests to [^;]*anon/);
  });
  it("partners see only requests of active pairs", () => {
    const at = all.indexOf('create policy "own or active pair key requests"');
    expect(all.slice(at, all.indexOf(";", at))).toContain("r.status = 'active'");
  });
  it("helpers locked; create needs a signed-in, non-anonymous caller", () => {
    for (const sig of ["key_request_helper_ok(uuid, uuid)", "key_request_for_helper(uuid)"]) {
      expect(all).toContain(`revoke execute on function public.${sig} from public, anon, authenticated`);
    }
    expect(fnBody("create_key_request")).toContain("v_user uuid := public.vault_caller()");
    expect(fnBody("key_request_helper_ok")).toContain("auth.uid() <> p_requester");
  });
  it("create: commitment only, safe label, membership, rate and open limits, push throttle", () => {
    const c = fnBody("create_key_request");
    expect(c).toContain("octet_length(p_commitment) <> 32");
    expect(c).toContain("p_label !~ '^[a-za-z0-9 ._()/+-]{1,40}$'");
    expect(c).toContain("r.status = 'active'");
    expect(c).toContain("pg_advisory_xact_lock(hashtext('key_requests:' || v_user::text))");
    expect(c).toContain("created_at > now() - interval '1 hour') >= 6");
    expect(c).toContain("status in ('open', 'begun', 'revealed', 'answered')) >= 3");
    expect(c).toContain("created_at > now() - interval '15 minutes'");
    expect(c.indexOf("pg_advisory_xact_lock")).toBeLessThan(c.indexOf("too many requests"));
    expect(c).not.toContain("device_pubkey");
    expect(c.indexOf("insert into public.key_requests")).toBeLessThan(c.indexOf("push_event"));
  });
  it("begin/answer/deny lock the requester first and check scope", () => {
    const h = fnBody("key_request_for_helper");
    expect(h.indexOf("pg_advisory_xact_lock")).toBeLessThan(h.indexOf("for update"));
    expect(h).toContain("coalesce(public.key_request_helper_ok(v_req.requester, v_req.relationship_id), false)");
    expect(h).toContain("if not found");
    for (const fn of ["begin_key_request", "answer_key_request", "deny_key_request"]) {
      expect(fnBody(fn)).toContain("public.key_request_for_helper(p_id)");
    }
  });
  it("steps in order: begin from open only, several per scope locks, reveal checks the commitment", () => {
    const b = fnBody("begin_key_request");
    expect(b).toContain("v_req.status <> 'open'");
    expect(b).toContain("relationship_id is not distinct from v_req.relationship_id");
    expect(b).toContain("> 1 then raise exception 'several requests'");
    const r = fnBody("reveal_key_request");
    expect(r).toContain("requester = auth.uid() and status = 'begun'");
    expect(r).toContain("commitment = sha256(p_pubkey || p_nonce)");
    const a = fnBody("answer_key_request");
    expect(a).toContain("v_req.status <> 'revealed'");
    expect(a).toContain("v_req.responder is distinct from auth.uid()");
    const f = fnBody("finish_key_request");
    expect(f).toContain("requester = auth.uid()");
    expect(f).toContain("sealed_payload = null");
  });
  it("RPC grants: authenticated only", () => {
    for (const sig of [
      "create_key_request(uuid, bytea, text)",
      "begin_key_request(uuid, bytea)",
      "reveal_key_request(uuid, bytea, bytea)",
      "answer_key_request(uuid, bytea)",
      "deny_key_request(uuid)",
      "finish_key_request(uuid)",
    ]) {
      expect(all).toContain(`revoke execute on function public.${sig} from public, anon`);
      expect(all).toContain(`grant execute on function public.${sig} to authenticated`);
    }
  });
});
