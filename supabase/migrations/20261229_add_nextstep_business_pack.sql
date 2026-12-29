-- Seed: Pack 4 Livres « NextStep Business — De l'idée à l'entreprise » (KORYXA)
-- Prix de lancement : 5 000 FCFA (au lieu de 8 000 FCFA)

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
    'nextstep-business-pack-4-livres',
    '4 livres pour passer de l’idée à l’entreprise — NextStep Business',
    'Adjo Sylvie AWASSIMI & Yayra LAMADOKOU',
    'Le pack complet NextStep Business (4 livres pratiques + guide de démarrage, 179 pages A4) : trouver une idée rentable avec peu, valider parmi 30 business accessibles, décrocher ses premiers clients et structurer son entreprise.',
    '/assets/books/nextstep-business-pack-4-livres-cover.jpg',
    5000,
    8000,
    'XOF',
    '2026-12-29T00:00:00+00:00',
    '2027-01-31T23:59:59+00:00',
    true
)
on conflict (slug) do update set
    title = excluded.title,
    author = excluded.author,
    short_description = excluded.short_description,
    cover_url = excluded.cover_url,
    launch_price_amount = excluded.launch_price_amount,
    regular_price_amount = excluded.regular_price_amount,
    launch_starts_at = excluded.launch_starts_at,
    launch_ends_at = excluded.launch_ends_at,
    is_active = excluded.is_active,
    updated_at = now();
