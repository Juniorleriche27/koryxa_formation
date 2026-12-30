-- Update book titles, sales-focused descriptions, and v3 high-contrast covers

update public.digital_products
set
    title = 'De l’idée à l’entreprise en 4 étapes',
    author = 'Adjo Sylvie AWASSIMI & Yayra LAMADOKOU',
    short_description = 'Lancer un business rentable à côté de son salaire sans risquer son épargne. Coffret pratique 4 volumes + guide de démarrage (179 pages A4) : 30 idées accessibles, validation terrain, 13 scripts de vente et 19 outils financiers en FCFA.',
    cover_url = '/assets/books/nextstep-4-etapes-cover-v3.jpg',
    updated_at = now()
where slug = 'nextstep-business-pack-4-livres';

update public.digital_products
set
    title = 'La statistique en entreprise',
    author = 'KORYXA',
    short_description = 'Maîtriser vos chiffres pour augmenter vos ventes et vos bénéfices. 20 chapitres concrets, cas réels et exercices corrigés pour transformer vos données en décisions rentables et livrer des rapports fiables (80 pages PDF + 4 simulateurs interactifs).',
    cover_url = '/assets/books/statistique-en-entreprise-cover-v3.jpg',
    updated_at = now()
where slug = 'statistique-appliquee-entreprise';
