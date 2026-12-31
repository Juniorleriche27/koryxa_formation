from datetime import datetime, timezone
from fastapi import HTTPException, status
from app.database import get_service_supabase
from app.services.checkout_leads_service import mark_checkout_lead_status
from app.services.koryxa_identity_service import get_or_create_identity_profile
from app.services.meta_capi_service import send_purchase_capi
from app.services.partner_attribution_service import sync_partner_sale


def _course_by_slug(course_slug: str) -> dict:
    db = get_service_supabase()
    result = (
        db.table("courses")
        .select("id,slug,title,is_published,price_amount,price_currency,partner_product_slug")
        .eq("slug", course_slug)
        .limit(1)
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formation introuvable")
    course = result.data[0]
    if not course.get("is_published"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Formation non disponible à l'achat")
    if course.get("price_amount") is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Tarif non configuré")
    return course


def get_or_create_order(user, course_slug: str, partner_code: str | None = None) -> dict:
    db = get_service_supabase()
    course = _course_by_slug(course_slug)
    user_id = str(user.id)
    email = user.email or ""

    existing = (
        db.table("formation_orders")
        .select("*")
        .eq("learner_user_id", user_id)
        .eq("course_id", course["id"])
        .in_("status", ["pending", "payment_submitted", "paid"])
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if existing.data:
        return {**existing.data[0], "course_slug": course["slug"], "course_title": course["title"]}

    payload = {
        "learner_user_id": user_id,
        "learner_email": email,
        "course_id": course["id"],
        "amount": course["price_amount"],
        "currency": course.get("price_currency") or "XOF",
        "status": "pending",
        "partner_code": partner_code.strip() if partner_code else None,
        "partner_attribution_status": "pending" if partner_code and partner_code.strip() else None,
    }
    created = db.table("formation_orders").insert(payload).execute()
    if not created.data:
        raise HTTPException(status_code=500, detail="Impossible de créer la commande")
    return {**created.data[0], "course_slug": course["slug"], "course_title": course["title"]}


def list_orders(user) -> list[dict]:
    db = get_service_supabase()
    result = (
        db.table("formation_orders")
        .select("*,courses(slug)")
        .eq("learner_user_id", str(user.id))
        .order("created_at", desc=True)
        .execute()
    )
    orders = []
    for row in result.data or []:
        course = row.pop("courses", None) or {}
        row["course_slug"] = course.get("slug", "")
        orders.append(row)
    return orders


def submit_payment(user, order_id: str, payment_method: str, payment_reference: str) -> dict:
    db = get_service_supabase()
    owned = (
        db.table("formation_orders")
        .select("*,courses(slug)")
        .eq("id", order_id)
        .eq("learner_user_id", str(user.id))
        .limit(1)
        .execute()
    )
    if not owned.data:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    order = owned.data[0]
    if order["status"] == "paid":
        return {**order, "course_slug": (order.get("courses") or {}).get("slug", "")}
    if order["status"] not in {"pending", "payment_submitted"}:
        raise HTTPException(status_code=409, detail="Cette commande ne peut plus recevoir de paiement")

    duplicate = (
        db.table("formation_orders")
        .select("id")
        .eq("payment_reference", payment_reference.strip())
        .neq("id", order_id)
        .limit(1)
        .execute()
    )
    if duplicate.data:
        raise HTTPException(status_code=409, detail="Référence de paiement déjà utilisée")

    updated = (
        db.table("formation_orders")
        .update({
            "payment_method": payment_method,
            "payment_reference": payment_reference.strip(),
            "status": "payment_submitted",
        })
        .eq("id", order_id)
        .execute()
    )
    row = updated.data[0]
    row["course_slug"] = (order.get("courses") or {}).get("slug", "")
    return row


def confirm_payment_and_enroll(order_id: str, new_status: str) -> dict:
    db = get_service_supabase()
    result = db.table("formation_orders").select("*").eq("id", order_id).limit(1).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    order = result.data[0]

    if new_status == "failed":
        if order["status"] == "paid":
            raise HTTPException(status_code=409, detail="Une commande payée ne peut pas être rejetée")
        updated = db.table("formation_orders").update({"status": "failed"}).eq("id", order_id).execute()
        return {"order": updated.data[0], "enrollment": None}

    if order["status"] not in {"payment_submitted", "paid"}:
        raise HTTPException(status_code=409, detail="Le paiement doit d'abord être soumis")

    now = datetime.now(timezone.utc).isoformat()
    if order["status"] != "paid":
        paid = db.table("formation_orders").update({"status": "paid", "paid_at": now}).eq("id", order_id).execute()
        order = paid.data[0]

    existing = (
        db.table("formation_enrollments")
        .select("*")
        .eq("learner_user_id", order["learner_user_id"])
        .eq("course_id", order["course_id"])
        .limit(1)
        .execute()
    )
    if existing.data:
        enrollment = existing.data[0]
        if enrollment["status"] != "active":
            refreshed = (
                db.table("formation_enrollments")
                .update({"status": "active", "order_id": order_id, "access_source": "purchase", "revoked_at": None})
                .eq("id", enrollment["id"])
                .execute()
            )
            enrollment = refreshed.data[0]
    else:
        created = (
            db.table("formation_enrollments")
            .insert({
                "learner_user_id": order["learner_user_id"],
                "course_id": order["course_id"],
                "order_id": order_id,
                "status": "active",
                "access_source": "purchase",
            })
            .execute()
        )
        enrollment = created.data[0]

    course_result = db.table("courses").select("slug,partner_product_slug").eq("id", order["course_id"]).limit(1).execute()
    course_row = course_result.data[0] if course_result.data else {}
    course_slug = course_row.get("slug", "")
    partner_product_slug = course_row.get("partner_product_slug")
    attribution = sync_partner_sale(order, course_slug, partner_product_slug) if order.get("partner_code") else {"required": False, "synced": False}

    refreshed_order = db.table("formation_orders").select("*").eq("id", order_id).limit(1).execute()
    return {
        "order": refreshed_order.data[0] if refreshed_order.data else order,
        "enrollment": enrollment,
        "partner_attribution": attribution,
    }


def list_enrollments(user) -> list[dict]:
    db = get_service_supabase()
    result = (
        db.table("formation_enrollments")
        .select("*,courses(slug)")
        .eq("learner_user_id", str(user.id))
        .order("created_at", desc=True)
        .execute()
    )
    enrollments = []
    for row in result.data or []:
        course = row.pop("courses", None) or {}
        row["course_slug"] = course.get("slug", "")
        enrollments.append(row)
    return enrollments


def list_active_course_slugs_for_identity(identity_user_id: str | None = None, email: str | None = None) -> list[str]:
    db = get_service_supabase()
    profile_id: str | None = None

    clean_identity = (identity_user_id or "").strip()
    clean_email = (email or "").strip().lower()

    if clean_identity:
        res = (
            db.table("profiles")
            .select("id")
            .eq("koryxa_identity_user_id", clean_identity)
            .limit(1)
            .execute()
        )
        if res.data:
            profile_id = str(res.data[0]["id"])

    if not profile_id and clean_email:
        res = db.table("profiles").select("id").ilike("email", clean_email).limit(1).execute()
        if res.data:
            profile_id = str(res.data[0]["id"])

    if not profile_id:
        return []

    now_iso = datetime.now(timezone.utc).isoformat()
    enroll_res = (
        db.table("formation_enrollments")
        .select("status,access_until,courses(slug)")
        .eq("learner_user_id", profile_id)
        .eq("status", "active")
        .execute()
    )

    slugs: list[str] = []
    for row in enroll_res.data or []:
        access_until = row.get("access_until")
        if access_until and str(access_until) < now_iso:
            continue
        slug = (row.get("courses") or {}).get("slug")
        if slug and slug not in slugs:
            slugs.append(slug)
    return slugs


CAREER_PACKS = {
    "full-stack-data-analyst": {
        "title": "Pack Full-Stack Data Analyst",
        "courses": ["excel-data-analyst", "sql-data-analyst", "power-bi-data-analyst"],
    },
    "data-scientist-ai-engineer": {
        "title": "Pack Data Scientist & AI Engineer",
        "courses": ["python-data-analyst", "statistics-data-science-python", "machine-learning-python", "llm-rag"],
    },
    "data-ultimate-all-access": {
        "title": "Pack Data Ultimate All-Access",
        "courses": [
            "python-data-analyst",
            "excel-data-analyst",
            "sql-data-analyst",
            "power-bi-data-analyst",
            "statistics-data-science-python",
            "machine-learning-python",
            "data-engineering-python-sql",
            "llm-rag",
        ],
    },
}


def _dispatch_verified_purchase_capi(
    *,
    transaction_id: str,
    item_type: str,
    item_slug: str,
    amount: float,
    currency: str,
    learner_email: str | None,
    clerk_user_id: str | None,
    purchase_attempt_id: str | None,
    fallback_title: str | None = None,
) -> dict:
    lead = mark_checkout_lead_status(
        status_value="paid",
        transaction_id=transaction_id,
        purchase_attempt_id=purchase_attempt_id,
        learner_email=learner_email,
        item_slug=item_slug,
    )
    content_name = (
        (lead or {}).get("product_title")
        or fallback_title
        or item_slug.replace("-", " ").title()
    )
    return send_purchase_capi(
        transaction_id=transaction_id,
        item_slug=item_slug,
        item_type=item_type,
        content_name=content_name,
        amount=amount,
        currency=currency or "XOF",
        email=learner_email or (lead or {}).get("learner_email"),
        phone=(lead or {}).get("customer_phone"),
        full_name=(lead or {}).get("customer_name"),
        external_id=clerk_user_id or (lead or {}).get("identity_user_id") or learner_email,
        client_ip=(lead or {}).get("client_ip"),
        client_user_agent=(lead or {}).get("client_user_agent"),
        fbp=(lead or {}).get("meta_fbp"),
        fbc=(lead or {}).get("meta_fbc"),
        event_source_url=(lead or {}).get("event_source_url"),
        async_mode=True,
    )


def process_koryxa_pay_webhook(payload, send_capi: bool = True) -> dict:
    db = get_service_supabase()
    now = datetime.now(timezone.utc).isoformat()

    event = payload.event
    if payload.item_type == "book":
        from app.services.books_service import confirm_book_payment, get_book_catalog_item, mark_book_order_failed

        if event == "payment.failed":
            mark_checkout_lead_status(
                status_value="failed",
                transaction_id=payload.transaction_id,
                purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
                learner_email=payload.learner_email,
                item_slug=payload.item_slug,
            )
            return mark_book_order_failed(
                product_slug=payload.item_slug,
                transaction_id=payload.transaction_id,
                purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
            )
        if event == "order.created":
            return {
                "success": True,
                "status": "pending",
                "event": "order.created",
                "transaction_id": payload.transaction_id,
                "entitlement_active": False,
            }
        book_res = confirm_book_payment(
            product_slug=payload.item_slug,
            learner_email=payload.learner_email,
            transaction_id=payload.transaction_id,
            amount_paid=float(payload.amount),
            identity_user_id=payload.clerk_user_id,
            purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
        )
        book_title = payload.item_slug
        try:
            book_title = get_book_catalog_item(payload.item_slug).get("title", book_title)
        except Exception:
            pass
        if send_capi:
            book_res["meta_capi"] = _dispatch_verified_purchase_capi(
                transaction_id=payload.transaction_id,
                item_type="book",
                item_slug=payload.item_slug,
                amount=float(payload.amount),
                currency=payload.currency,
                learner_email=payload.learner_email,
                clerk_user_id=payload.clerk_user_id,
                purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
                fallback_title=book_title,
            )
        return book_res

    if event == "payment.failed":
        mark_checkout_lead_status(
            status_value="failed",
            transaction_id=payload.transaction_id,
            purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
            learner_email=payload.learner_email,
            item_slug=payload.item_slug,
        )
        return {
            "success": True,
            "status": "acknowledged",
            "event": "payment.failed",
            "transaction_id": payload.transaction_id,
        }

    # Résolution des cours concernés
    if payload.item_type == "pack":
        pack_info = CAREER_PACKS.get(payload.item_slug)
        if not pack_info:
            raise HTTPException(status_code=404, detail=f"Pack inconnu : {payload.item_slug}")
        course_slugs = pack_info["courses"]
    elif payload.item_type == "challenge":
        learner_email = payload.learner_email.strip().lower()
        capi_info = _dispatch_verified_purchase_capi(
            transaction_id=payload.transaction_id,
            item_type="challenge",
            item_slug=payload.item_slug,
            amount=float(payload.amount),
            currency=payload.currency,
            learner_email=learner_email,
            clerk_user_id=payload.clerk_user_id,
            purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
            fallback_title="Challenge IA, Données & Rentabilité",
        )
        return {
            "success": True,
            "transaction_id": payload.transaction_id,
            "item_type": "challenge",
            "item_slug": payload.item_slug,
            "enrolled_courses": [payload.item_slug],
            "learner_email": learner_email,
            "orders_count": 1,
            "meta_capi": capi_info,
        }
    else:
        course_slugs = [payload.item_slug]

    learner_email = payload.learner_email.strip().lower()
    identity_ref = str(payload.clerk_user_id or "").strip()
    is_real_clerk_id = bool(identity_ref and "@" not in identity_ref and not identity_ref.lower().startswith("email:"))
    learner_display_name = learner_email
    try:
        lead_res = (
            db.table("checkout_leads")
            .select("customer_name")
            .ilike("learner_email", learner_email)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        if lead_res.data and str(lead_res.data[0].get("customer_name") or "").strip():
            learner_display_name = str(lead_res.data[0]["customer_name"]).strip()
    except Exception:
        pass
    profile = get_or_create_identity_profile(
        identity_user_id=identity_ref if is_real_clerk_id else f"email:{learner_email}",
        email=learner_email,
        name=learner_display_name,
    )
    learner_user_id = str(profile["id"])

    base_ref = (payload.payment_reference or payload.transaction_id or "").strip()
    payment_method = (payload.payment_method or "other").strip() or "other"

    enrolled_courses = []
    created_orders = []

    for idx, slug in enumerate(course_slugs):
        course_result = db.table("courses").select("id,slug,title,price_amount").eq("slug", slug).limit(1).execute()
        if not course_result.data:
            continue
        course = course_result.data[0]
        course_id = course["id"]

        course_payment_ref = (
            f"{base_ref}:{slug}"
            if (payload.item_type == "pack" and base_ref)
            else (base_ref or None)
        )
        course_amount = float(payload.amount) if (payload.item_type != "pack" or idx == 0) else 0.0

        # Création ou mise à jour idempotente de la commande
        existing_order_res = (
            db.table("formation_orders")
            .select("*")
            .eq("learner_user_id", learner_user_id)
            .eq("course_id", course_id)
            .in_("status", ["pending", "payment_submitted", "paid"])
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        order_row = (existing_order_res.data or [None])[0]

        if order_row:
            if order_row.get("status") != "paid":
                update_payload = {
                    "status": "paid",
                    "payment_method": payment_method,
                    "paid_at": now,
                }
                if course_payment_ref and not order_row.get("payment_reference"):
                    update_payload["payment_reference"] = course_payment_ref
                if payload.partner_code and not order_row.get("partner_code"):
                    update_payload["partner_code"] = payload.partner_code
                updated_order = (
                    db.table("formation_orders")
                    .update(update_payload)
                    .eq("id", order_row["id"])
                    .execute()
                )
                order_row = (updated_order.data or [order_row])[0]
            created_orders.append(order_row)
        else:
            order_payload = {
                "learner_user_id": learner_user_id,
                "learner_email": learner_email,
                "course_id": course_id,
                "amount": course_amount,
                "currency": payload.currency,
                "status": "paid",
                "payment_method": payment_method,
                "payment_reference": course_payment_ref,
                "partner_code": payload.partner_code,
                "paid_at": now,
            }
            order_res = db.table("formation_orders").insert(order_payload).execute()
            if order_res.data:
                order_row = order_res.data[0]
                created_orders.append(order_row)

        order_id = order_row.get("id") if order_row else None

        # Création ou activation de l'enrollment (access_source='purchase' conforme à la contrainte SQL)
        existing_enrollment = (
            db.table("formation_enrollments")
            .select("*")
            .eq("learner_user_id", learner_user_id)
            .eq("course_id", course_id)
            .limit(1)
            .execute()
        )

        if existing_enrollment.data:
            enroll_row = existing_enrollment.data[0]
            enroll_update = {
                "status": "active",
                "access_source": "purchase",
                "revoked_at": None,
                "access_until": None,
            }
            if order_id and not enroll_row.get("order_id"):
                enroll_update["order_id"] = order_id
            db.table("formation_enrollments").update(enroll_update).eq("id", enroll_row["id"]).execute()
        else:
            enroll_insert = {
                "learner_user_id": learner_user_id,
                "course_id": course_id,
                "status": "active",
                "access_source": "purchase",
            }
            if order_id:
                enroll_insert["order_id"] = order_id
            db.table("formation_enrollments").insert(enroll_insert).execute()

        enrolled_courses.append(slug)

    pack_title = (
        CAREER_PACKS.get(payload.item_slug, {}).get("title")
        if payload.item_type == "pack"
        else None
    )
    capi_info = (
        _dispatch_verified_purchase_capi(
            transaction_id=payload.transaction_id,
            item_type=payload.item_type,
            item_slug=payload.item_slug,
            amount=float(payload.amount),
            currency=payload.currency,
            learner_email=learner_email,
            clerk_user_id=payload.clerk_user_id,
            purchase_attempt_id=getattr(payload, "purchase_attempt_id", None),
            fallback_title=pack_title or payload.item_slug.replace("-", " ").title(),
        )
        if send_capi
        else {"sent": False, "skipped": True}
    )

    return {
        "success": True,
        "transaction_id": payload.transaction_id,
        "item_type": payload.item_type,
        "item_slug": payload.item_slug,
        "enrolled_courses": enrolled_courses,
        "learner_email": learner_email,
        "orders_count": len(created_orders),
        "meta_capi": capi_info,
    }
