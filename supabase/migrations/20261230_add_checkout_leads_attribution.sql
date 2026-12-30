-- Checkout leads & 90-day Meta/UTM attribution table
-- Stores initiated checkouts for WhatsApp recovery and high-EMQ Meta Conversions API (CAPI)

create table if not exists public.checkout_leads (
    purchase_attempt_id text primary key,
    learner_email text null,
    customer_name text null,
    customer_phone text null,
    identity_user_id text null,
    item_type text not null,
    item_slug text not null,
    product_title text null,
    amount integer not null default 0,
    currency text not null default 'XOF',
    status text not null default 'initiated' check (status in ('initiated', 'paid', 'failed')),
    transaction_id text null,
    meta_fbp text null,
    meta_fbc text null,
    fbclid text null,
    client_ip text null,
    client_user_agent text null,
    event_source_url text null,
    utm_source text null,
    utm_medium text null,
    utm_campaign text null,
    utm_content text null,
    utm_term text null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_checkout_leads_status_created
    on public.checkout_leads (status, created_at desc);

create index if not exists idx_checkout_leads_email_slug
    on public.checkout_leads (lower(learner_email), item_slug);
