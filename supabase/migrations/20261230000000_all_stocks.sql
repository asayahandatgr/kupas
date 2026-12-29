-- Perluasan ke semua saham BEI. Lihat design.md bagian 21.

alter table public.stocks
  add column sub_sector   text,
  add column board        text,            -- papan pencatatan: Utama, Pengembangan, Akselerasi, Pemantauan Khusus
  add column listing_date date,
  add column is_listed    boolean not null default true,  -- false kalau sudah tidak ada di daftar BEI terbaru
  add column first_date   date;            -- tanggal data harga pertama di daily_prices

create index stocks_listed_idx on public.stocks (is_listed) where is_listed;

-- Batas global panggilan Gemini per hari (zona WIB), karena cache per saham per tanggal
-- tidak lagi cukup membatasi kuota saat jumlah saham ratusan.
create table public.ai_daily_usage (
  date   date primary key,
  count  integer not null default 0
);
alter table public.ai_daily_usage enable row level security;
revoke all on public.ai_daily_usage from anon, authenticated;

-- Tambah hitungan secara atomik. Mengembalikan true kalau masih di bawah batas.
create function public.take_ai_quota(p_date date, p_limit integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_count integer;
begin
  insert into public.ai_daily_usage as u (date, count)
  values (p_date, 1)
  on conflict (date) do update set count = u.count + 1
  returning u.count into new_count;
  return new_count <= p_limit;
end;
$$;

revoke execute on function public.take_ai_quota(date, integer) from public, anon, authenticated;
grant execute on function public.take_ai_quota(date, integer) to service_role;
