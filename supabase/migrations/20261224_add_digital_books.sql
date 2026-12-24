-- Digital Books & Publications (separate from courses)
-- Supports server-side launch pricing window, locked orders, and protected entitlements.

create table if not exists public.digital_products (
    slug text primary key,
    title text not null,
    author text not null default 'KORYXA',
    short_description text not null,
    cover_url text not null,
    launch_price_amount integer not null default 2000,
    regular_price_amount integer not null default 7500,
    currency text not null default 'XOF',
    launch_starts_at timestamptz not null,
    launch_ends_at timestamptz not null,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.digital_product_orders (
    id uuid primary key default gen_random_uuid(),
    product_slug text not null references public.digital_products(slug) on delete restrict,
    learner_user_id uuid null,
    identity_user_id text null,
    learner_email text not null,
    purchase_attempt_id text not null unique,
    quoted_amount integer not null,
    currency text not null default 'XOF',
    pricing_tier text not null default 'launch',
    status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
    payment_transaction_id text null,
    paid_at timestamptz null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_digital_product_orders_email
    on public.digital_product_orders (product_slug, lower(learner_email));

create table if not exists public.digital_product_entitlements (
    id uuid primary key default gen_random_uuid(),
    product_slug text not null references public.digital_products(slug) on delete restrict,
    learner_user_id uuid null,
    identity_user_id text null,
    learner_email text not null,
    order_id uuid null references public.digital_product_orders(id) on delete set null,
    status text not null default 'active' check (status in ('active', 'revoked')),
    access_source text not null default 'purchase' check (access_source in ('purchase', 'admin_grant')),
    granted_at timestamptz not null default now(),
    revoked_at timestamptz null
);

create unique index if not exists uq_digital_product_entitlements_slug_email
    on public.digital_product_entitlements (product_slug, lower(learner_email));

create index if not exists idx_digital_product_entitlements_identity
    on public.digital_product_entitlements (product_slug, identity_user_id);

-- Seed: « La statistique appliquée à l’entreprise » (KORYXA)
-- Shared 2-week launch window: 2026-12-24 00:00:00 UTC to 2027-01-07 23:59:59 UTC
insert into public.digital_products (
    slug,
    title,
    author,
    short_description,
    cover_url,
    launch_price_amount,
    regular_price_amount,
    currency,
    launch_starts_at,
    launch_ends_at,
    is_active
)
values (
    'statistique-appliquee-entreprise',
    'La statistique appliquée à l’entreprise',
    'KORYXA',
    '20 chapitres expliqués simplement, des applications concrètes et des exercices corrigés pour comprendre et utiliser la statistique dans l’entreprise.',
    '/assets/books/statistique-entreprise-cover.png',
    2000,
    7500,
    'XOF',
    '2026-12-24T00:00:00+00:00',
    '2027-01-07T23:59:59+00:00',
    true
)
on conflict (slug) do nothing;
