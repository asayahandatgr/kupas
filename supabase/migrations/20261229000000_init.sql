-- Skema Kupas versi 12 jam. Lihat design.md bagian 6.

create table public.stocks (
  ticker      text primary key check (ticker ~ '^[A-Z]{4}$'),
  name        text not null,
  sector      text not null,
  is_lq45     boolean not null default true,
  updated_at  timestamptz not null default now()
);

create table public.daily_prices (
  ticker  text not null references public.stocks(ticker) on delete cascade,
  date    date not null,
  open    numeric not null,
  high    numeric not null,
  low     numeric not null,
  close   numeric not null,
  volume  bigint not null,
  primary key (ticker, date)
);

create table public.stock_snapshots (
  ticker         text primary key references public.stocks(ticker) on delete cascade,
  date           date not null,
  close          numeric not null,
  change_1d_pct  numeric,
  change_1m_pct  numeric,
  change_1y_pct  numeric,
  sma20          numeric,
  sma50          numeric,
  sma200         numeric,
  rsi14          numeric,
  macd           numeric,
  macd_signal    numeric,
  volume         bigint,
  volume_avg20   numeric,
  high_52w       numeric,
  low_52w        numeric,
  sparkline      numeric[] not null default '{}',
  updated_at     timestamptz not null default now()
);

create table public.backtests (
  id          uuid primary key default gen_random_uuid(),
  ticker      text not null references public.stocks(ticker),
  strategy    jsonb not null,
  params      jsonb not null,
  start_date  date not null,
  end_date    date not null,
  result      jsonb not null,
  created_at  timestamptz not null default now()
);

create table public.ai_cache (
  key         text primary key,
  response    text not null,
  created_at  timestamptz not null default now()
);

-- Row Level Security: semua tabel aktif. Tanpa kebijakan insert/update/delete,
-- jadi hanya service role (server) yang bisa menulis.
alter table public.stocks enable row level security;
alter table public.daily_prices enable row level security;
alter table public.stock_snapshots enable row level security;
alter table public.backtests enable row level security;
alter table public.ai_cache enable row level security;

create policy "stocks dibaca publik" on public.stocks for select to anon, authenticated using (true);
create policy "harga dibaca publik" on public.daily_prices for select to anon, authenticated using (true);
create policy "snapshot dibaca publik" on public.stock_snapshots for select to anon, authenticated using (true);
create policy "backtest dibaca publik" on public.backtests for select to anon, authenticated using (true);
-- ai_cache: tidak ada kebijakan, hanya server.

-- Hak akses tabel. Supabase memberi grant default ke anon; batasi ke select saja.
revoke all on public.stocks, public.daily_prices, public.stock_snapshots, public.backtests, public.ai_cache
  from anon, authenticated;
grant select on public.stocks, public.daily_prices, public.stock_snapshots, public.backtests to anon, authenticated;
