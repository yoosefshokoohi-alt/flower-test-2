-- این اسکریپت را یک‌بار در Supabase > SQL Editor اجرا کنید

create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('manager', 'seller')),
  created_at timestamptz default now()
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  taste text,
  type text not null default 'retail' check (type in ('retail', 'consignment')),
  occasions jsonb not null default '[]',
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete set null,
  code int not null,
  items text not null,
  delivery_date date,
  amount numeric default 0,
  status text not null default 'registered' check (status in ('registered','preparing','delivered','settled')),
  paid boolean default false,
  created_at timestamptz default now()
);

create table if not exists consignments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete cascade,
  item_label text default 'دسته‌گل مینی',
  qty int not null,
  unit_price numeric not null,
  date date not null,
  sold int not null default 0,
  returned int not null default 0,
  settled boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  item text not null,
  amount numeric not null,
  source text not null,
  date date not null,
  settled boolean not null default false,
  created_at timestamptz default now()
);

-- فعال‌سازی امنیت سطح ردیف: فقط کاربرهای واردشده (اعضای تیم) به داده‌ها دسترسی دارند
alter table profiles enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table consignments enable row level security;
alter table expenses enable row level security;

create policy "team can read profiles" on profiles for select using (auth.role() = 'authenticated');
create policy "user can insert own profile" on profiles for insert with check (auth.uid() = id);
create policy "user can update own profile" on profiles for update using (auth.uid() = id);

create policy "team full access customers" on customers for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "team full access orders" on orders for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "team full access consignments" on consignments for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "team full access expenses" on expenses for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
