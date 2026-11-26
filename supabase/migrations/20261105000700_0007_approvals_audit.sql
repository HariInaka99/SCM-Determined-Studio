create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  kind public.approval_kind not null,
  order_id uuid references public.orders(id) on delete cascade,
  requested_by uuid not null default auth.uid(),
  reason text not null check (length(trim(reason)) > 0),
  payload jsonb not null default '{}'::jsonb,
  status public.approval_status not null default 'pending',
  decided_by uuid,
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now()
);
create index idx_approvals_pending on public.approvals(status, created_at) where status = 'pending';
create unique index uq_approval_pending_order_kind on public.approvals(order_id, kind) where status = 'pending' and order_id is not null;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text,
  action text not null,
  actor_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index idx_audit_table_time on public.audit_logs(table_name, created_at desc);

create or replace function public.log_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (table_name, record_id, action, actor_id, old_data, new_data)
  values (tg_table_name,
          coalesce(to_jsonb(coalesce(new, old))->>'id', to_jsonb(coalesce(new, old))->>'user_id'),
          tg_op, (select auth.uid()),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['orders','order_items','payments','approvals','stock_counts','packing_checks',
                           'user_roles','materials','consumption_rules','product_size_specs','studio_settings','shipments']
  loop
    execute format('create trigger trg_audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.log_audit()', t);
  end loop;
end $$;
