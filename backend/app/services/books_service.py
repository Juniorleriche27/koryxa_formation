"""
Service for KORYXA Digital Books (distinct from courses).
Handles server-side launch pricing window, locked orders, entitlements,
limited public previews, and protected PDF / Interactive HTML delivery.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import HTTPException

from app.config import settings
from app.database import get_service_supabase

_SYNC_LOCK = threading.Lock()
_SUPABASE_BOOKS_SYNCED = False

DEFAULT_BOOK_SLUG = "statistique-appliquee-entreprise"
NEXTSTEP_PACK_SLUG = "nextstep-business-pack-4-livres"
ASSETS_BASE_DIR = Path(__file__).resolve().parents[2] / "assets" / "books"

DEFAULT_PRODUCTS: dict[str, dict[str, Any]] = {
    NEXTSTEP_PACK_SLUG: {
        "slug": NEXTSTEP_PACK_SLUG,
        "title": "De l’idée à l’entreprise en 4 étapes",
        "author": "KORYXA",
        "short_description": (
            "Lancer un business rentable à côté de son salaire sans risquer son épargne. "
            "Coffret pratique 4 volumes (178 pages A4) + guide de démarrage : 30 idées accessibles, "
            "méthode de validation terrain, 13 scripts de vente et 19 outils financiers en FCFA."
        ),
        "cover_url": "/assets/books/nextstep-4-etapes-cover-v3.jpg",
        "launch_price_amount": 5000,
        "regular_price_amount": 8000,
        "currency": "XOF",
        "launch_starts_at": os.getenv("NEXTSTEP_LAUNCH_STARTS_AT", "2026-12-29T00:00:00+00:00"),
        "launch_ends_at": os.getenv("NEXTSTEP_LAUNCH_ENDS_AT", "2027-01-31T23:59:59+00:00"),
        "is_active": True,
        "pdf_filename": "NextStep-Business-Pack-4-Livres.zip",
        "interactive_filename": None,
        "pages_count": 178,
        "chapters_count": 4,
        "parts_count": 4,
        "category": "Entrepreneuriat & Business",
        "badge": "Coffret 4 volumes · 5 PDF + ZIP",
        "announcement": "Prix de lancement : 5 000 FCFA le coffret complet de 4 livres (au lieu de 8 000 FCFA).",
        "downloads": [
            {
                "id": "pack",
                "label": "Tout le Coffret complet (.ZIP · 5 PDF)",
                "filename": "NextStep-Business-Pack-4-Livres.zip",
                "media_type": "application/zip",
                "pages": 178,
                "is_bundle": True,
            },
            {
                "id": "guide",
                "label": "Guide : Commencez ici (1 page)",
                "filename": "COMMENCEZ-ICI.pdf",
                "media_type": "application/pdf",
                "pages": 1,
                "is_bundle": False,
            },
            {
                "id": "livre-1",
                "label": "Livre 1 — Trouver une idée rentable et démarrer avec peu (40 p.)",
                "filename": "01-Trouver-une-idee-rentable.pdf",
                "media_type": "application/pdf",
                "pages": 40,
                "is_bundle": False,
            },
            {
                "id": "livre-2",
                "label": "Livre 2 — 30 idées de business accessibles et validation (48 p.)",
                "filename": "02-30-idees-de-business-et-validation.pdf",
                "media_type": "application/pdf",
                "pages": 48,
                "is_bundle": False,
            },
            {
                "id": "livre-3",
                "label": "Livre 3 — Trouver ses premiers clients et premières ventes (42 p.)",
                "filename": "03-Trouver-ses-premiers-clients.pdf",
                "media_type": "application/pdf",
                "pages": 42,
                "is_bundle": False,
            },
            {
                "id": "livre-4",
                "label": "Livre 4 — Gérer son argent et transformer son activité (48 p.)",
                "filename": "04-Gerer-son-argent-et-son-entreprise.pdf",
                "media_type": "application/pdf",
                "pages": 48,
                "is_bundle": False,
            },
        ],
        "formats": [
            {
                "id": "pdf",
                "label": "5 fichiers PDF en téléchargement direct (1 clic)",
                "description": "Téléchargez librement le guide « Commencez ici » et chacun des 4 livres séparément sur téléphone ou ordinateur, sans besoin de dézipper.",
            },
            {
                "id": "zip",
                "label": "Archive complète .ZIP incluse (178 pages + guide)",
                "description": "Les 4 volumes complets, le guide de démarrage, 30 fiches business, 13 scripts de vente et 19 outils financiers en un seul clic.",
            },
        ],
    },
    DEFAULT_BOOK_SLUG: {
        "slug": DEFAULT_BOOK_SLUG,
        "title": "La statistique en entreprise",
        "author": "KORYXA",
        "short_description": (
            "Maîtriser vos chiffres pour augmenter vos ventes et vos bénéfices. "
            "20 chapitres concrets, cas réels et exercices corrigés pour transformer vos données "
            "en décisions rentables et livrer des rapports fiables (80 pages PDF + 4 simulateurs interactifs)."
        ),
        "cover_url": "/assets/books/statistique-en-entreprise-cover-v3.jpg",
        "launch_price_amount": 2000,
        "regular_price_amount": 7500,
        "currency": "XOF",
        "launch_starts_at": os.getenv("BOOK_LAUNCH_STARTS_AT", "2026-12-24T00:00:00+00:00"),
        "launch_ends_at": os.getenv("BOOK_LAUNCH_ENDS_AT", "2027-01-07T23:59:59+00:00"),
        "is_active": True,
        "pdf_filename": "La_statistique_appliquee_a_l_entreprise_KORYXA.pdf",
        "interactive_filename": "edition_interactive.html",
        "pages_count": 80,
        "chapters_count": 20,
        "parts_count": 5,
        "category": "Statistiques & Data",
        "badge": "Ouvrage pratique · PDF + Interactif",
        "announcement": "Prix de lancement : 2 000 FCFA pendant deux semaines. Ensuite : 7 500 FCFA.",
        "downloads": [
            {
                "id": "pdf",
                "label": "Ouvrage complet (PDF · 80 pages)",
                "filename": "La_statistique_appliquee_a_l_entreprise_KORYXA.pdf",
                "media_type": "application/pdf",
                "pages": 80,
                "is_bundle": False,
            }
        ],
        "formats": [
            {
                "id": "pdf",
                "label": "PDF téléchargeable (80 pages)",
                "description": "20 chapitres clairs, graphiques vectoriels, cas réels d’entreprise, exercices et corrigés détaillés.",
            },
            {
                "id": "interactive",
                "label": "Édition interactive dans la plateforme",
                "description": "Lecture web confortable, 4 simulateurs interactifs, étapes progressives et corrigés masquables.",
            },
        ],
    },
}

LIMITED_PREVIEWS_BY_SLUG: dict[str, dict[str, Any]] = {
    DEFAULT_BOOK_SLUG: {
        "slug": DEFAULT_BOOK_SLUG,
        "title": "La statistique en entreprise",
        "author": "KORYXA",
        "cover_url": "/assets/books/statistique-en-entreprise-cover-v3.jpg",
        "toc_parts": [
            {
                "part": "PARTIE I : COMPRENDRE LES DONNÉES",
                "chapters": [
                    "Chapitre 1 : À quoi sert la statistique dans une entreprise ?",
                    "Chapitre 2 : Quelles informations peut-on étudier ?",
                    "Chapitre 3 : Comment recueillir des données fiables ?",
                    "Chapitre 4 : Comment ranger et présenter les données ?",
                ],
            },
            {
                "part": "PARTIE II : COMPRENDRE LES CHIFFRES",
                "chapters": [
                    "Chapitre 5 : Les proportions et les pourcentages",
                    "Chapitre 6 : La moyenne, la médiane et la valeur la plus fréquente",
                    "Chapitre 7 : Pourquoi les chiffres sont-ils parfois très différents ?",
                    "Chapitre 8 : Comment comparer des groupes et suivre une évolution ?",
                ],
            },
            {
                "part": "PARTIE III : COMPRENDRE LE HASARD",
                "chapters": [
                    "Chapitre 9 : Les probabilités : quelles chances qu’un événement arrive ?",
                    "Chapitre 10 : Les lois de probabilité : comprendre les situations qui se répètent",
                    "Chapitre 11 : Étudier une partie des clients pour mieux connaître l’ensemble",
                    "Chapitre 12 : Donner une estimation et montrer sa marge d’incertitude",
                ],
            },
            {
                "part": "PARTIE IV : RÉPONDRE À DES QUESTIONS",
                "chapters": [
                    "Chapitre 13 : Une différence est-elle due au hasard ?",
                    "Chapitre 14 : Comment comparer plusieurs groupes ?",
                    "Chapitre 15 : Deux choses évoluent-elles ensemble ?",
                    "Chapitre 16 : Comment estimer une valeur à partir d’une autre ?",
                ],
            },
            {
                "part": "PARTIE V : APPLIQUER EN ENTREPRISE",
                "chapters": [
                    "Chapitre 17 : Comprendre les ventes au fil du temps et faire des prévisions",
                    "Chapitre 18 : Étudier les clients et leurs réponses à une enquête",
                    "Chapitre 19 : Surveiller la qualité et repérer les résultats inhabituels",
                    "Chapitre 20 : Une étude complète d’entreprise, expliquée pas à pas",
                ],
            },
        ],
        "excerpt": {
            "heading": "Extrait — Avant-propos & Chapitre 1",
            "paragraphs": [
                "Beaucoup d’étudiants et de professionnels connaissent des formules de statistique sans toujours savoir à quoi elles servent dans la réalité. Ce livre part des situations concrètes de l’entreprise : ventes, retards de livraison, satisfaction client, stocks et qualité.",
                "Chapitre 1 — À quoi sert la statistique dans une entreprise ? Chaque jour, une entreprise produit des chiffres : nombre d’articles vendus, délais de livraison, taux de retour, montants de commandes. Pris un par un, ces chiffres se ressemblent ou se contredisent. La statistique permet de les organiser, de les résumer fidèlement et d’en tirer des décisions mesurées.",
                "Exemple du Chapitre 1 (Boutique d’Amina) : sur une semaine, Amina vend 80 cahiers, 120 stylos et 10 sacs. La statistique descriptive aide à visualiser immédiatement la part de chaque famille d’articles et à préparer le réapprovisionnement sans se fier à une simple impression.",
            ],
            "notice": "Aperçu limité avant achat. L’achat débloque le livre complet (80 pages PDF téléchargeable + édition interactive avec simulateurs, graphiques et corrigés).",
        },
    },
    NEXTSTEP_PACK_SLUG: {
        "slug": NEXTSTEP_PACK_SLUG,
        "title": "De l’idée à l’entreprise en 4 étapes",
        "author": "KORYXA",
        "cover_url": "/assets/books/nextstep-4-etapes-cover-v3.jpg",
        "toc_parts": [
            {
                "part": "LIVRE 1 · TROUVER UNE IDÉE RENTABLE ET DÉMARRER AVEC PEU (40 PAGES)",
                "chapters": [
                    "Introduction — Le vrai point de départ",
                    "Chapitre 1 — Le capital ne remplace pas la stratégie",
                    "Chapitre 2 — Les huit critères d’une idée solide",
                    "Chapitre 3 — Trouver l’idée adaptée à ta situation",
                    "Ton choix final et ton plan d’action de 14 jours",
                ],
            },
            {
                "part": "LIVRE 2 · 30 IDÉES DE BUSINESS ACCESSIBLES ET COMMENT LES VALIDER (48 PAGES)",
                "chapters": [
                    "Carte des 30 idées & familles d’activités accessibles",
                    "Partie 1 — Les 30 fiches business complètes (client, offre, budget de test, risque)",
                    "2 tableaux comparatifs pour sélectionner tes 3 meilleures pistes",
                    "Partie 2 — Valider sur le terrain sans se raconter d’histoire (11 outils)",
                    "Dossier final de validation avant d’investir",
                ],
            },
            {
                "part": "LIVRE 3 · TROUVER SES PREMIERS CLIENTS ET RÉALISER SES PREMIÈRES VENTES (42 PAGES)",
                "chapters": [
                    "Le système commercial minimum",
                    "Partie 1 — Construire une offre facile à comprendre",
                    "Partie 2 — Prospecter, écouter et conduire la vente (13 modèles de messages)",
                    "Transformer la première vente en confiance & tableau de bord commercial",
                    "Partie 3 — Programme commercial concret de 14 jours",
                ],
            },
            {
                "part": "LIVRE 4 · GÉRER SON ARGENT ET TRANSFORMER SON ACTIVITÉ EN ENTREPRISE (48 PAGES)",
                "chapters": [
                    "Partie 1 — Coûts, marge, seuil de rentabilité, trésorerie et réinvestissement",
                    "Partie 2 — Organiser stock, fournisseurs, clients, qualité et délégation",
                    "Choisir les bons outils numériques selon un besoin réel",
                    "Partie 3 — Grandir sans fragiliser l’entreprise (19 outils et tableaux)",
                    "Plan de consolidation 30 à 90 jours",
                ],
            },
        ],
        "excerpt": {
            "heading": "Extrait — Mot des auteurs (Collection NextStep Business)",
            "paragraphs": [
                "Beaucoup de personnes veulent entreprendre, mais restent bloquées entre deux idées : « il me faut beaucoup d’argent » et « il suffit de se lancer ». Un projet sérieux commence par une question plus utile : quel problème puis-je résoudre, pour qui, avec les ressources que je peux réellement mobiliser ?",
                "Une bonne idée n’est pas celle qui impressionne le plus. C’est celle qu’un client comprend, désire et peut acheter — et que tu peux exécuter correctement. Avec des exemples concrets en FCFA, 30 fiches business, 13 modèles de messages commerciaux et 19 outils de gestion financière.",
                "Vendre crée du mouvement. Gérer transforme ce mouvement en entreprise. Ce pack de 4 volumes te guide étape par étape : choisir ton idée, la valider sur le terrain, décrocher tes premières ventes puis piloter ta marge et ta trésorerie.",
            ],
            "notice": "Aperçu avant achat. L’achat débloque immédiatement les 5 fichiers PDF en téléchargement individuel (1 clic sur téléphone) + l’archive complète .ZIP (178 pages A4 + guide de démarrage).",
        },
    },
}

LIMITED_PREVIEW_DATA: dict[str, Any] = LIMITED_PREVIEWS_BY_SLUG[DEFAULT_BOOK_SLUG]


def _local_db_path() -> Path:
    custom = os.getenv("BOOKS_LOCAL_DB_PATH")
    if custom:
        return Path(custom)
    return Path(__file__).resolve().parents[2] / "data" / "books_local.sqlite3"


def _get_sqlite_conn() -> sqlite3.Connection:
    db_path = _local_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS digital_products (
            slug TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            short_description TEXT NOT NULL,
            cover_url TEXT NOT NULL,
            launch_price_amount INTEGER NOT NULL,
            regular_price_amount INTEGER NOT NULL,
            currency TEXT NOT NULL,
            launch_starts_at TEXT NOT NULL,
            launch_ends_at TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS digital_product_orders (
            id TEXT PRIMARY KEY,
            product_slug TEXT NOT NULL,
            identity_user_id TEXT,
            learner_email TEXT NOT NULL,
            purchase_attempt_id TEXT NOT NULL UNIQUE,
            quoted_amount INTEGER NOT NULL,
            currency TEXT NOT NULL,
            pricing_tier TEXT NOT NULL,
            status TEXT NOT NULL,
            payment_transaction_id TEXT,
            paid_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS digital_product_entitlements (
            id TEXT PRIMARY KEY,
            product_slug TEXT NOT NULL,
            identity_user_id TEXT,
            learner_email TEXT NOT NULL,
            order_id TEXT,
            status TEXT NOT NULL DEFAULT 'active',
            access_source TEXT NOT NULL DEFAULT 'purchase',
            granted_at TEXT NOT NULL,
            revoked_at TEXT
        );
        CREATE UNIQUE INDEX IF NOT EXISTS uq_local_entitlement_slug_email
            ON digital_product_entitlements (product_slug, learner_email);
        """
    )
    # Ensure default product exists in sqlite fallback
    for slug, prod in DEFAULT_PRODUCTS.items():
        conn.execute(
            """
            INSERT OR IGNORE INTO digital_products
            (slug, title, author, short_description, cover_url, launch_price_amount, regular_price_amount, currency, launch_starts_at, launch_ends_at, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                prod["slug"],
                prod["title"],
                prod["author"],
                prod["short_description"],
                prod["cover_url"],
                prod["launch_price_amount"],
                prod["regular_price_amount"],
                prod["currency"],
                prod["launch_starts_at"],
                prod["launch_ends_at"],
                1 if prod["is_active"] else 0,
            ),
        )
    conn.commit()
    return conn


def _parse_iso(ts: str | datetime) -> datetime:
    if isinstance(ts, datetime):
        return ts.astimezone(timezone.utc) if ts.tzinfo else ts.replace(tzinfo=timezone.utc)
    cleaned = str(ts).strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _use_supabase_books() -> bool:
    if os.getenv("BOOKS_FORCE_SQLITE", "").strip().lower() in ("1", "true", "yes"):
        return False
    return True


def _merge_product_meta(row: dict[str, Any]) -> dict[str, Any]:
    slug = str(row.get("slug") or "")
    meta = DEFAULT_PRODUCTS.get(slug, {})
    merged = dict(row)
    # Toujours appliquer nos titres, descriptions et couvertures éditoriales v3 canoniques pour les ouvrages connus
    if meta:
        merged["title"] = meta["title"]
        merged["author"] = meta["author"]
        merged["short_description"] = meta["short_description"]
        merged["cover_url"] = meta["cover_url"]
    merged.setdefault("pdf_filename", meta.get("pdf_filename"))
    merged.setdefault("interactive_filename", meta.get("interactive_filename"))
    merged.setdefault("pages_count", meta.get("pages_count", 80))
    merged.setdefault("chapters_count", meta.get("chapters_count", 12))
    merged.setdefault("parts_count", meta.get("parts_count", 3))
    merged.setdefault("category", meta.get("category", "Éditions KORYXA"))
    merged.setdefault("badge", meta.get("badge", "PDF téléchargeable"))
    if "announcement" not in merged and meta.get("announcement"):
        merged["announcement"] = meta["announcement"]
    if "formats" not in merged and meta.get("formats"):
        merged["formats"] = meta["formats"]
    if "downloads" not in merged and meta.get("downloads"):
        merged["downloads"] = meta["downloads"]
    return merged


def _ensure_supabase_product_exists(db: Any, slug: str) -> None:
    meta = DEFAULT_PRODUCTS.get(slug)
    if not meta:
        return
    try:
        res = (
            db.table("digital_products")
            .select("slug,title,author,short_description,cover_url,is_active")
            .eq("slug", slug)
            .limit(1)
            .execute()
        )
        now_iso = datetime.now(timezone.utc).isoformat()
        if res.data:
            existing = res.data[0]
            updates: dict[str, Any] = {}
            for field in ("title", "author", "short_description", "cover_url", "is_active"):
                desired = bool(meta.get(field, True)) if field == "is_active" else meta[field]
                if existing.get(field) != desired:
                    updates[field] = desired
            if updates:
                updates["updated_at"] = now_iso
                db.table("digital_products").update(updates).eq("slug", slug).execute()
            return
        db.table("digital_products").insert(
            {
                "slug": meta["slug"],
                "title": meta["title"],
                "author": meta["author"],
                "short_description": meta["short_description"],
                "cover_url": meta["cover_url"],
                "launch_price_amount": int(meta["launch_price_amount"]),
                "regular_price_amount": int(meta["regular_price_amount"]),
                "currency": meta.get("currency", "XOF"),
                "launch_starts_at": meta["launch_starts_at"],
                "launch_ends_at": meta["launch_ends_at"],
                "is_active": bool(meta.get("is_active", True)),
                "created_at": now_iso,
                "updated_at": now_iso,
            }
        ).execute()
    except Exception:
        pass


def is_books_catalog_synced() -> bool:
    return _SUPABASE_BOOKS_SYNCED


def sync_default_books_to_supabase(force: bool = False) -> dict[str, Any]:
    """
    Synchronise automatiquement tous les livres/coffrets de DEFAULT_PRODUCTS
    vers la table Supabase public.digital_products (insertion des nouveaux livres
    et mise à jour des titres, descriptions et couvertures des livres existants,
    tout en préservant d'éventuels réglages manuels de tarifs admin).
    """
    global _SUPABASE_BOOKS_SYNCED
    if not _use_supabase_books():
        return {"synced": False, "reason": "sqlite_mode", "count": 0}
    if _SUPABASE_BOOKS_SYNCED and not force:
        return {"synced": True, "already_synced": True, "count": len(DEFAULT_PRODUCTS)}

    with _SYNC_LOCK:
        if _SUPABASE_BOOKS_SYNCED and not force:
            return {"synced": True, "already_synced": True, "count": len(DEFAULT_PRODUCTS)}
        try:
            db = get_service_supabase()
            synced_slugs: list[str] = []
            for slug in DEFAULT_PRODUCTS.keys():
                _ensure_supabase_product_exists(db, slug)
                synced_slugs.append(slug)
            _SUPABASE_BOOKS_SYNCED = True
            return {"synced": True, "slugs": synced_slugs, "count": len(synced_slugs)}
        except Exception as exc:
            return {"synced": False, "error": str(exc), "count": 0}


def _get_product_row(slug: str) -> dict[str, Any]:
    if _use_supabase_books():
        if not _SUPABASE_BOOKS_SYNCED:
            sync_default_books_to_supabase()
        try:
            db = get_service_supabase()
            res = db.table("digital_products").select("*").eq("slug", slug).limit(1).execute()
            if res.data:
                return _merge_product_meta(dict(res.data[0]))
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        row = conn.execute("SELECT * FROM digital_products WHERE slug = ?", (slug,)).fetchone()
        if row:
            d = dict(row)
            d["is_active"] = bool(d.get("is_active", 1))
            return _merge_product_meta(d)
    finally:
        conn.close()

    if slug in DEFAULT_PRODUCTS:
        return dict(DEFAULT_PRODUCTS[slug])

    raise HTTPException(status_code=404, detail=f"Livre introuvable : {slug}")


def _list_all_product_slugs() -> list[str]:
    slugs: list[str] = list(DEFAULT_PRODUCTS.keys())
    if _use_supabase_books():
        try:
            db = get_service_supabase()
            res = db.table("digital_products").select("slug,is_active").execute()
            for row in res.data or []:
                s = str(row.get("slug") or "").strip()
                if s and row.get("is_active", True) and s not in slugs:
                    slugs.append(s)
        except Exception:
            pass
    return slugs


def _format_fcfa(amount: int) -> str:
    return f"{int(amount):,}".replace(",", " ")


def compute_book_pricing(product: dict[str, Any], now: datetime | None = None) -> dict[str, Any]:
    current_dt = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    launch_start = _parse_iso(product["launch_starts_at"])
    launch_end = _parse_iso(product["launch_ends_at"])
    launch_price = int(product["launch_price_amount"])
    regular_price = int(product["regular_price_amount"])

    is_launch = launch_start <= current_dt <= launch_end
    current_price = launch_price if is_launch else regular_price
    pricing_tier = "launch" if is_launch else "regular"
    default_announcement = (
        f"Prix de lancement : {_format_fcfa(launch_price)} FCFA. Tarif normal : {_format_fcfa(regular_price)} FCFA."
        if is_launch and launch_price < regular_price
        else f"Tarif officiel : {_format_fcfa(current_price)} FCFA."
    )

    return {
        "current_price": current_price,
        "launch_price": launch_price,
        "regular_price": regular_price,
        "currency": product.get("currency", "XOF"),
        "is_launch_active": is_launch,
        "pricing_tier": pricing_tier,
        "launch_starts_at": launch_start.isoformat(),
        "launch_ends_at": launch_end.isoformat(),
        "announcement": product.get("announcement") or default_announcement,
    }


def get_book_catalog_item(slug: str, now: datetime | None = None) -> dict[str, Any]:
    product = _get_product_row(slug)
    pricing = compute_book_pricing(product, now=now)
    pages_count = int(product.get("pages_count", 80))
    chapters_count = int(product.get("chapters_count", 12))
    has_interactive = bool(product.get("interactive_filename"))
    default_formats = [
        {
            "id": "pdf",
            "label": "PDF téléchargeable",
            "description": f"{pages_count} pages mises en page, {chapters_count} chapitres, applications pratiques et corrigés.",
        }
    ]
    if has_interactive:
        default_formats.append(
            {
                "id": "interactive",
                "label": "Édition interactive dans la plateforme",
                "description": "Lecture web confortable directement dans votre espace KORYXA.",
            }
        )
    return {
        "slug": product["slug"],
        "title": product["title"],
        "author": product["author"],
        "short_description": product["short_description"],
        "cover_url": product["cover_url"],
        "category": product.get("category", "Éditions KORYXA"),
        "badge": product.get("badge", "PDF + Édition interactive" if has_interactive else "PDF téléchargeable"),
        "has_interactive": has_interactive,
        "pages_count": pages_count,
        "chapters_count": chapters_count,
        "parts_count": int(product.get("parts_count", 3)),
        "formats": product.get("formats") or default_formats,
        "downloads": product.get("downloads") or [],
        "pricing": pricing,
    }


def list_books_catalog(now: datetime | None = None) -> list[dict[str, Any]]:
    if _use_supabase_books() and not _SUPABASE_BOOKS_SYNCED:
        sync_default_books_to_supabase()
    items: list[dict[str, Any]] = []
    for slug in _list_all_product_slugs():
        try:
            product = _get_product_row(slug)
            if not product.get("is_active", True):
                continue
            items.append(get_book_catalog_item(slug, now=now))
        except Exception:
            continue
    return items


def get_book_preview(slug: str) -> dict[str, Any]:
    preview = LIMITED_PREVIEWS_BY_SLUG.get(slug)
    if preview:
        return preview
    product = _get_product_row(slug)
    return {
        "slug": product["slug"],
        "title": product["title"],
        "author": product["author"],
        "cover_url": product["cover_url"],
        "toc_parts": [],
        "excerpt": {
            "heading": "Présentation de l’ouvrage",
            "paragraphs": [product["short_description"]],
            "notice": "L’achat débloque immédiatement l’ouvrage complet dans votre espace KORYXA.",
        },
    }


def create_or_get_book_order(
    product_slug: str,
    purchase_attempt_id: str,
    learner_email: str,
    identity_user_id: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """
    Create or return a locked book order for a given purchase_attempt_id.
    The quoted_amount is calculated strictly server-side and locked for this attempt
    so a purchase started during launch stays coherent when payment validates.
    """
    product = _get_product_row(product_slug)
    pricing = compute_book_pricing(product, now=now)
    clean_email = learner_email.strip().lower()
    clean_identity = (identity_user_id or "").strip() or None
    now_iso = (now or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            _ensure_supabase_product_exists(db, product_slug)
            existing = (
                db.table("digital_product_orders")
                .select("*")
                .eq("purchase_attempt_id", purchase_attempt_id)
                .limit(1)
                .execute()
            )
            if existing.data:
                return dict(existing.data[0])
            created = (
                db.table("digital_product_orders")
                .insert(
                    {
                        "product_slug": product_slug,
                        "identity_user_id": clean_identity,
                        "learner_email": clean_email,
                        "purchase_attempt_id": purchase_attempt_id,
                        "quoted_amount": pricing["current_price"],
                        "currency": pricing["currency"],
                        "pricing_tier": pricing["pricing_tier"],
                        "status": "pending",
                        "created_at": now_iso,
                        "updated_at": now_iso,
                    }
                )
                .execute()
            )
            return dict(created.data[0])
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        existing = conn.execute(
            "SELECT * FROM digital_product_orders WHERE purchase_attempt_id = ?",
            (purchase_attempt_id,),
        ).fetchone()
        if existing:
            return dict(existing)
        order_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO digital_product_orders
            (id, product_slug, identity_user_id, learner_email, purchase_attempt_id, quoted_amount, currency, pricing_tier, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
            """,
            (
                order_id,
                product_slug,
                clean_identity,
                clean_email,
                purchase_attempt_id,
                pricing["current_price"],
                pricing["currency"],
                pricing["pricing_tier"],
                now_iso,
                now_iso,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM digital_product_orders WHERE id = ?", (order_id,)).fetchone()
        return dict(row)
    finally:
        conn.close()


def mark_book_order_failed(
    product_slug: str,
    transaction_id: str,
    purchase_attempt_id: str | None = None,
) -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    if _use_supabase_books():
        try:
            db = get_service_supabase()
            if purchase_attempt_id:
                db.table("digital_product_orders").update(
                    {"status": "failed", "payment_transaction_id": transaction_id, "updated_at": now_iso}
                ).eq("purchase_attempt_id", purchase_attempt_id).execute()
            return {"success": True, "status": "failed", "transaction_id": transaction_id, "entitlement_granted": False}
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        if purchase_attempt_id:
            conn.execute(
                "UPDATE digital_product_orders SET status = 'failed', payment_transaction_id = ?, updated_at = ? WHERE purchase_attempt_id = ?",
                (transaction_id, now_iso, purchase_attempt_id),
            )
            conn.commit()
        return {"success": True, "status": "failed", "transaction_id": transaction_id, "entitlement_granted": False}
    finally:
        conn.close()


def confirm_book_payment(
    product_slug: str,
    learner_email: str,
    transaction_id: str,
    amount_paid: int | float,
    identity_user_id: str | None = None,
    purchase_attempt_id: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """
    Verify amount coherence against locked order (if present) or valid server price,
    mark order paid, and grant permanent entitlement.
    """
    product = _get_product_row(product_slug)
    pricing = compute_book_pricing(product, now=now)
    clean_email = learner_email.strip().lower()
    clean_identity = (identity_user_id or "").strip() or None
    now_iso = (now or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()
    paid_int = int(round(float(amount_paid)))

    # Validate paid amount against locked order or valid server price
    expected_amount: int | None = None
    order_id: str | None = None

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            _ensure_supabase_product_exists(db, product_slug)
            if purchase_attempt_id:
                o_res = (
                    db.table("digital_product_orders")
                    .select("*")
                    .eq("purchase_attempt_id", purchase_attempt_id)
                    .limit(1)
                    .execute()
                )
                if o_res.data:
                    order = o_res.data[0]
                    order_id = str(order["id"])
                    expected_amount = int(order["quoted_amount"])
            if expected_amount is None:
                expected_amount = pricing["current_price"]
            if paid_int < expected_amount:
                raise HTTPException(
                    status_code=409,
                    detail=f"Montant payé ({paid_int} XOF) inférieur au montant attendu ({expected_amount} XOF)",
                )
            if order_id:
                db.table("digital_product_orders").update(
                    {
                        "status": "paid",
                        "payment_transaction_id": transaction_id,
                        "paid_at": now_iso,
                        "updated_at": now_iso,
                    }
                ).eq("id", order_id).execute()
            else:
                created_order = (
                    db.table("digital_product_orders")
                    .insert(
                        {
                            "product_slug": product_slug,
                            "identity_user_id": clean_identity,
                            "learner_email": clean_email,
                            "purchase_attempt_id": purchase_attempt_id or f"tx-{transaction_id}",
                            "quoted_amount": paid_int,
                            "currency": pricing["currency"],
                            "pricing_tier": pricing["pricing_tier"],
                            "status": "paid",
                            "payment_transaction_id": transaction_id,
                            "paid_at": now_iso,
                            "created_at": now_iso,
                            "updated_at": now_iso,
                        }
                    )
                    .execute()
                )
                order_id = str(created_order.data[0]["id"])

            # Upsert entitlement
            existing_ent = (
                db.table("digital_product_entitlements")
                .select("*")
                .eq("product_slug", product_slug)
                .ilike("learner_email", clean_email)
                .limit(1)
                .execute()
            )
            if existing_ent.data:
                existing_id = str(existing_ent.data[0].get("identity_user_id") or "").strip()
                keep_existing_id = bool(existing_id and not existing_id.lower().startswith("email:"))
                incoming_is_guest = bool(clean_identity and clean_identity.lower().startswith("email:"))
                effective_ent_id = (
                    existing_id if (keep_existing_id and incoming_is_guest) else (clean_identity or existing_id or None)
                )
                db.table("digital_product_entitlements").update(
                    {
                        "status": "active",
                        "identity_user_id": effective_ent_id,
                        "order_id": order_id,
                        "access_source": "purchase",
                        "revoked_at": None,
                    }
                ).eq("id", existing_ent.data[0]["id"]).execute()
            else:
                db.table("digital_product_entitlements").insert(
                    {
                        "product_slug": product_slug,
                        "identity_user_id": clean_identity,
                        "learner_email": clean_email,
                        "order_id": order_id,
                        "status": "active",
                        "access_source": "purchase",
                        "granted_at": now_iso,
                    }
                ).execute()
            return {
                "success": True,
                "item_type": "book",
                "item_slug": product_slug,
                "learner_email": clean_email,
                "transaction_id": transaction_id,
                "amount_verified": paid_int,
                "entitlement_active": True,
            }
        except HTTPException:
            raise
        except Exception:
            pass

    # SQLite local fallback
    conn = _get_sqlite_conn()
    try:
        if purchase_attempt_id:
            row = conn.execute(
                "SELECT * FROM digital_product_orders WHERE purchase_attempt_id = ?",
                (purchase_attempt_id,),
            ).fetchone()
            if row:
                order_id = row["id"]
                expected_amount = int(row["quoted_amount"])
        if expected_amount is None:
            expected_amount = pricing["current_price"]
        if paid_int < expected_amount:
            raise HTTPException(
                status_code=409,
                detail=f"Montant payé ({paid_int} XOF) inférieur au montant attendu ({expected_amount} XOF)",
            )
        if order_id:
            conn.execute(
                "UPDATE digital_product_orders SET status = 'paid', payment_transaction_id = ?, paid_at = ?, updated_at = ? WHERE id = ?",
                (transaction_id, now_iso, now_iso, order_id),
            )
        else:
            order_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO digital_product_orders
                (id, product_slug, identity_user_id, learner_email, purchase_attempt_id, quoted_amount, currency, pricing_tier, status, payment_transaction_id, paid_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?)
                """,
                (
                    order_id,
                    product_slug,
                    clean_identity,
                    clean_email,
                    purchase_attempt_id or f"tx-{transaction_id}",
                    paid_int,
                    pricing["currency"],
                    pricing["pricing_tier"],
                    transaction_id,
                    now_iso,
                    now_iso,
                    now_iso,
                ),
            )
        existing_ent = conn.execute(
            "SELECT * FROM digital_product_entitlements WHERE product_slug = ? AND lower(learner_email) = ?",
            (product_slug, clean_email),
        ).fetchone()
        if existing_ent:
            conn.execute(
                "UPDATE digital_product_entitlements SET status = 'active', identity_user_id = COALESCE(?, identity_user_id), order_id = ?, access_source = 'purchase', revoked_at = NULL WHERE id = ?",
                (clean_identity, order_id, existing_ent["id"]),
            )
        else:
            conn.execute(
                """
                INSERT INTO digital_product_entitlements
                (id, product_slug, identity_user_id, learner_email, order_id, status, access_source, granted_at)
                VALUES (?, ?, ?, ?, ?, 'active', 'purchase', ?)
                """,
                (str(uuid.uuid4()), product_slug, clean_identity, clean_email, order_id, now_iso),
            )
        conn.commit()
        return {
            "success": True,
            "item_type": "book",
            "item_slug": product_slug,
            "learner_email": clean_email,
            "transaction_id": transaction_id,
            "amount_verified": paid_int,
            "entitlement_active": True,
        }
    finally:
        conn.close()


def grant_book_access_admin(
    product_slug: str,
    learner_email: str,
    identity_user_id: str | None = None,
) -> dict[str, Any]:
    _get_product_row(product_slug)
    clean_email = learner_email.strip().lower()
    clean_identity = (identity_user_id or "").strip() or None
    now_iso = datetime.now(timezone.utc).isoformat()

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            _ensure_supabase_product_exists(db, product_slug)
            existing = (
                db.table("digital_product_entitlements")
                .select("*")
                .eq("product_slug", product_slug)
                .ilike("learner_email", clean_email)
                .limit(1)
                .execute()
            )
            if existing.data:
                db.table("digital_product_entitlements").update(
                    {"status": "active", "access_source": "admin_grant", "revoked_at": None}
                ).eq("id", existing.data[0]["id"]).execute()
            else:
                db.table("digital_product_entitlements").insert(
                    {
                        "product_slug": product_slug,
                        "identity_user_id": clean_identity,
                        "learner_email": clean_email,
                        "status": "active",
                        "access_source": "admin_grant",
                        "granted_at": now_iso,
                    }
                ).execute()
            return {"success": True, "product_slug": product_slug, "learner_email": clean_email, "status": "active"}
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        existing = conn.execute(
            "SELECT * FROM digital_product_entitlements WHERE product_slug = ? AND lower(learner_email) = ?",
            (product_slug, clean_email),
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE digital_product_entitlements SET status = 'active', access_source = 'admin_grant', revoked_at = NULL WHERE id = ?",
                (existing["id"],),
            )
        else:
            conn.execute(
                """
                INSERT INTO digital_product_entitlements
                (id, product_slug, identity_user_id, learner_email, status, access_source, granted_at)
                VALUES (?, ?, ?, ?, 'active', 'admin_grant', ?)
                """,
                (str(uuid.uuid4()), product_slug, clean_identity, clean_email, now_iso),
            )
        conn.commit()
        return {"success": True, "product_slug": product_slug, "learner_email": clean_email, "status": "active"}
    finally:
        conn.close()


def update_book_pricing_admin(
    product_slug: str,
    launch_starts_at: str | None = None,
    launch_ends_at: str | None = None,
    launch_price_amount: int | None = None,
    regular_price_amount: int | None = None,
) -> dict[str, Any]:
    current = _get_product_row(product_slug)
    updates: dict[str, Any] = {}
    if launch_starts_at is not None:
        updates["launch_starts_at"] = _parse_iso(launch_starts_at).isoformat()
    if launch_ends_at is not None:
        updates["launch_ends_at"] = _parse_iso(launch_ends_at).isoformat()
    if launch_price_amount is not None:
        updates["launch_price_amount"] = int(launch_price_amount)
    if regular_price_amount is not None:
        updates["regular_price_amount"] = int(regular_price_amount)

    if not updates:
        return get_book_catalog_item(product_slug)

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            updates["updated_at"] = datetime.now(timezone.utc).isoformat()
            db.table("digital_products").update(updates).eq("slug", product_slug).execute()
            return get_book_catalog_item(product_slug)
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        cols = [k for k in updates.keys() if k != "updated_at"]
        set_clause = ", ".join(f"{c} = ?" for c in cols)
        vals = [updates[c] for c in cols] + [product_slug]
        conn.execute(f"UPDATE digital_products SET {set_clause} WHERE slug = ?", vals)
        conn.commit()
    finally:
        conn.close()
    return get_book_catalog_item(product_slug)


def has_book_access(
    product_slug: str,
    identity_user_id: str | None = None,
    email: str | None = None,
) -> bool:
    clean_identity = (identity_user_id or "").strip()
    clean_email = (email or "").strip().lower()
    if not clean_identity and not clean_email:
        return False

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            if clean_email:
                res = (
                    db.table("digital_product_entitlements")
                    .select("id")
                    .eq("product_slug", product_slug)
                    .eq("status", "active")
                    .ilike("learner_email", clean_email)
                    .limit(1)
                    .execute()
                )
                if res.data:
                    return True
            if clean_identity:
                res = (
                    db.table("digital_product_entitlements")
                    .select("id")
                    .eq("product_slug", product_slug)
                    .eq("status", "active")
                    .eq("identity_user_id", clean_identity)
                    .limit(1)
                    .execute()
                )
                if res.data:
                    return True
            return False
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        if clean_email:
            row = conn.execute(
                "SELECT id FROM digital_product_entitlements WHERE product_slug = ? AND status = 'active' AND lower(learner_email) = ? LIMIT 1",
                (product_slug, clean_email),
            ).fetchone()
            if row:
                return True
        if clean_identity:
            row = conn.execute(
                "SELECT id FROM digital_product_entitlements WHERE product_slug = ? AND status = 'active' AND identity_user_id = ? LIMIT 1",
                (product_slug, clean_identity),
            ).fetchone()
            if row:
                return True
        return False
    finally:
        conn.close()


def list_user_books(
    identity_user_id: str | None = None,
    email: str | None = None,
) -> list[dict[str, Any]]:
    books: list[dict[str, Any]] = []
    for slug in _list_all_product_slugs():
        if has_book_access(slug, identity_user_id=identity_user_id, email=email):
            item = get_book_catalog_item(slug)
            books.append(
                {
                    "slug": item["slug"],
                    "title": item["title"],
                    "author": item["author"],
                    "short_description": item["short_description"],
                    "cover_url": item["cover_url"],
                    "pages_count": item["pages_count"],
                    "chapters_count": item["chapters_count"],
                    "has_interactive": item.get("has_interactive", True),
                    "downloads": item.get("downloads", []),
                }
            )
    return books


def get_protected_pdf_path(product_slug: str, file_id: str | None = None) -> tuple[Path, str]:
    product = _get_product_row(product_slug)
    downloads = product.get("downloads") or []
    selected_name: str | None = None
    media_type = "application/pdf"

    if file_id:
        clean_id = file_id.strip().lower()
        for item in downloads:
            if str(item.get("id", "")).strip().lower() == clean_id:
                selected_name = item.get("filename")
                media_type = item.get("media_type") or (
                    "application/zip" if str(selected_name).lower().endswith(".zip") else "application/pdf"
                )
                break
        if not selected_name:
            raise HTTPException(status_code=404, detail=f"Fichier introuvable : {file_id}")
    else:
        selected_name = product.get("pdf_filename")
        if selected_name and str(selected_name).lower().endswith(".zip"):
            media_type = "application/zip"

    if not selected_name:
        raise HTTPException(status_code=404, detail="Fichier introuvable")
    path = ASSETS_BASE_DIR / product_slug / selected_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Fichier indisponible sur le serveur")
    return path, media_type


def get_protected_interactive_html(product_slug: str) -> str:
    product = _get_product_row(product_slug)
    html_name = product.get("interactive_filename")
    if not html_name:
        raise HTTPException(status_code=404, detail="Édition interactive introuvable")
    path = ASSETS_BASE_DIR / product_slug / html_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Édition interactive indisponible sur le serveur")
    return path.read_text(encoding="utf-8")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * ((4 - len(value) % 4) % 4)
    return base64.urlsafe_b64decode((value + padding).encode())


def _book_token_secret() -> str:
    return (settings.KORYXA_IDENTITY_BRIDGE_KEY or "").strip()


def create_book_download_token(
    product_slug: str,
    learner_email: str,
    transaction_id: str,
    ttl_seconds: int = 60 * 60 * 24 * 7,
) -> str | None:
    """
    Génère un jeton HMAC-SHA256 signé après vérification d'un paiement réel KORYXA Pay.
    Permet à un acheteur sans compte préalable de télécharger immédiatement ses PDF/ZIP
    ou d'ouvrir l'édition interactive pendant 7 jours tout en restant lié à un accès actif.
    """
    secret = _book_token_secret()
    clean_email = (learner_email or "").strip().lower()
    clean_slug = (product_slug or "").strip()
    if not secret or not clean_email or not clean_slug:
        return None
    now_ts = int(datetime.now(timezone.utc).timestamp())
    payload = {
        "v": 1,
        "purpose": "book_dl",
        "slug": clean_slug,
        "email": clean_email,
        "tx": str(transaction_id or "").strip()[:120],
        "iat": now_ts,
        "exp": now_ts + int(ttl_seconds),
    }
    encoded = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(secret.encode("utf-8"), encoded.encode("utf-8"), hashlib.sha256).digest())
    return f"bdl1.{encoded}.{sig}"


def verify_book_download_token(token: str | None, expected_slug: str) -> dict[str, Any] | None:
    secret = _book_token_secret()
    raw = (token or "").strip()
    if not secret or not raw:
        return None
    parts = raw.split(".")
    if len(parts) != 3 or parts[0] != "bdl1":
        return None
    expected_sig = _b64url_encode(
        hmac.new(secret.encode("utf-8"), parts[1].encode("utf-8"), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(expected_sig, parts[2]):
        return None
    try:
        payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    except Exception:
        return None
    now_ts = int(datetime.now(timezone.utc).timestamp())
    if payload.get("v") != 1 or payload.get("purpose") != "book_dl":
        return None
    if str(payload.get("slug") or "") != expected_slug:
        return None
    if int(payload.get("exp") or 0) <= now_ts:
        return None
    email = str(payload.get("email") or "").strip().lower()
    if not email:
        return None
    # Double vérification temps réel : l'entitlement doit toujours être actif en base
    if not has_book_access(expected_slug, email=email):
        return None
    return payload
