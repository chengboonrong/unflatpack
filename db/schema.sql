create schema billing;
create table billing.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0)
);
create table billing.ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  reason text not null check (reason in ('signup', 'stripe', 'spend', 'refund', 'gift')),
  ref text not null unique,
  created_at timestamptz not null default now()
);
create index on billing.ledger (user_id, created_at);

-- Adds delta (may be negative) once per ref. Returns the new balance, or null when ref was already used.
create function billing.grant_credits(p_user uuid, p_delta int, p_reason text, p_ref text) returns int
language plpgsql as $$
declare b int;
begin
  insert into billing.ledger (user_id, delta, reason, ref) values (p_user, p_delta, p_reason, p_ref)
    on conflict (ref) do nothing;
  if not found then return null; end if;
  insert into billing.wallets (user_id, balance) values (p_user, p_delta)
    on conflict (user_id) do update set balance = billing.wallets.balance + excluded.balance
    returning balance into b;
  return b;
end $$;

-- Takes one credit for a guide. Raises no_credits or daily_limit.
create function billing.spend_credit(p_user uuid, p_ref text, p_daily int) returns int
language plpgsql as $$
declare b int;
begin
  perform 1 from billing.wallets where user_id = p_user for update;
  if (select count(*) from billing.ledger where user_id = p_user and reason = 'spend'
      and created_at > now() - interval '1 day') >= p_daily then
    raise exception 'daily_limit';
  end if;
  update billing.wallets set balance = balance - 1 where user_id = p_user and balance > 0 returning balance into b;
  if b is null then raise exception 'no_credits'; end if;
  insert into billing.ledger (user_id, delta, reason, ref) values (p_user, -1, 'spend', p_ref);
  return b;
end $$;

revoke all on schema billing from public;
revoke execute on all functions in schema billing from public;
