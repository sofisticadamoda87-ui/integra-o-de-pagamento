-- Sofisticada: payment confirmation hardening (safe migration / idempotent)
-- Apply in Supabase SQL editor (Lucas-only). No destructive operations.

alter table if exists public.orders
  add column if not exists slug text,
  add column if not exists paid_amount integer,
  add column if not exists transaction_nsu text,
  add column if not exists receipt_url text,
  add column if not exists user_id uuid null references auth.users(id),
  add column if not exists guest_token_hash text;

-- Helpful indexes (idempotent)
create index if not exists idx_orders_order_nsu on public.orders(order_nsu);
create index if not exists idx_orders_customer_email on public.orders(customer_email);
create index if not exists idx_orders_transaction_nsu on public.orders(transaction_nsu);
create index if not exists idx_orders_user_id on public.orders(user_id);

-- RLS: keep orders private. Service role bypasses RLS; anon/authenticated get no access by default.
alter table if exists public.orders enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'orders' and policyname = 'orders_select_own'
  ) then
    create policy orders_select_own on public.orders
      for select
      to authenticated
      using (auth.uid() = user_id);
  end if;
end $$;

-- No insert/update/delete policies for anon/authenticated: only service_role (bypasses RLS) writes.
