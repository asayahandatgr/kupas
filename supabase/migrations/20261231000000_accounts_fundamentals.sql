-- Fundamental, akun (watchlist, portofolio, notifikasi harga). Lihat design.md bagian 23.

-- Data fundamental per saham dari Yahoo Finance. Dibaca publik, ditulis server.
create table public.fundamentals (
  ticker          text primary key references public.stocks(ticker) on delete cascade,
  market_cap      numeric,
  pe              numeric,
  pbv             numeric,
  dividend_yield  numeric,       -- persen, contoh 6.04
  roe             numeric,       -- persen
  der             numeric,       -- rasio utang terhadap ekuitas, persen
  revenue         numeric,
  eps             numeric,
  net_income      jsonb not null default '[]',   -- [{ "year": 2025, "value": 57537287000000 }]
  updated_at      timestamptz not null default now()
);
alter table public.fundamentals enable row level security;
create policy "fundamental dibaca publik" on public.fundamentals for select to anon, authenticated using (true);
revoke all on public.fundamentals from anon, authenticated;
grant select on public.fundamentals to anon, authenticated;

-- Data milik pengguna. Hanya pemiliknya yang bisa membaca dan mengubah.
create table public.watchlists (
  user_id     uuid not null references auth.users(id) on delete cascade,
  ticker      text not null references public.stocks(ticker),
  created_at  timestamptz not null default now(),
  primary key (user_id, ticker)
);

create table public.holdings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  ticker      text not null references public.stocks(ticker),
  lots        integer not null check (lots > 0 and lots <= 10000000),
  avg_price   numeric not null check (avg_price > 0),
  created_at  timestamptz not null default now(),
  unique (user_id, ticker)
);

create table public.price_alerts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  ticker        text not null references public.stocks(ticker),
  direction     text not null check (direction in ('above', 'below')),
  price         numeric not null check (price > 0),
  created_at    timestamptz not null default now(),
  triggered_at  timestamptz,
  triggered_price numeric
);
create index price_alerts_open_idx on public.price_alerts (ticker) where triggered_at is null;

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

alter table public.watchlists enable row level security;
alter table public.holdings enable row level security;
alter table public.price_alerts enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "watchlist milik sendiri" on public.watchlists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "portofolio milik sendiri" on public.holdings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifikasi milik sendiri" on public.price_alerts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "langganan push milik sendiri" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.watchlists, public.holdings, public.price_alerts, public.push_subscriptions from anon;
grant select, insert, update, delete on public.watchlists, public.holdings, public.price_alerts, public.push_subscriptions
  to authenticated;
-- Pengguna tidak boleh menandai notifikasinya sendiri sebagai terkirim; itu tugas server.
revoke update on public.price_alerts from authenticated;

-- Batas jumlah per pengguna supaya tabel tidak bisa dibanjiri.
create function public.enforce_user_row_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
  max_rows integer := tg_argv[0]::integer;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= max_rows then
    raise exception 'Batas % baris per pengguna tercapai', max_rows using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger watchlists_limit before insert on public.watchlists
  for each row execute function public.enforce_user_row_limit(200);
create trigger holdings_limit before insert on public.holdings
  for each row execute function public.enforce_user_row_limit(200);
create trigger price_alerts_limit before insert on public.price_alerts
  for each row execute function public.enforce_user_row_limit(100);
create trigger push_subscriptions_limit before insert on public.push_subscriptions
  for each row execute function public.enforce_user_row_limit(10);
