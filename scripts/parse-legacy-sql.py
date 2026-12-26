#!/usr/bin/env python3
"""
Parses legacy Anosh Trading Laravel MySQL dump (`anoshtrading.sql`) into clean,
normalized JSON ready for `scripts/migrate-legacy-sql.mjs`.

Never prints customer emails, phone numbers, or password hashes to stdout.
"""
import argparse
import html
import json
import os
import re
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

BAHRAIN_TZ = timezone(timedelta(hours=3))
BAHRAIN_COUNTRY = "Kingdom of Bahrain"

STATUS_MAP = {
    "Order Delivered": "delivered",
    "Order Accepted": "accepted",
    "Order Processing": "processing",
    "Order On the way": "on_the_way",
    "Order Pending": "pending",
    "Order Canceled": "cancelled",
    "Order Rejected": "rejected",
}

MISSING_BRAND_FALLBACKS = {
    "8": {"name": "Nada", "nameAr": "ندى", "category": "water", "accentColor": "#0284C7"},
    "22": {"name": "Freez", "nameAr": "فريز", "category": "sparkling_water", "accentColor": "#0EA5E9"},
    "27": {"name": "Rawiya", "nameAr": "راوية", "category": "water", "accentColor": "#0369A1"},
    "28": {"name": "Maeen", "nameAr": "معين", "category": "water", "accentColor": "#0E3B66"},
}

CATEGORY_IMAGE_KEY = {
    "water": "product-water-20l",
    "sparkling_water": "product-water-sparkling",
    "soft_drinks": "product-soda-cola",
    "cakes_bakes": "product-cakes-bakes",
    "tissue": "product-tissue",
    "baby_care": "product-tissue",
}

BRAND_COLOR_PALETTE = [
    "#0284C7", "#0E3B66", "#9E1B2A", "#0369A1", "#D62839", "#0F766E", "#1D4ED8", "#B91C2E",
]


def split_values(val_str):
    rows = []
    i = 0
    n = len(val_str)
    while i < n:
        if val_str[i] == "(":
            i += 1
            row = []
            while i < n:
                while i < n and val_str[i] in " \t\r\n":
                    i += 1
                if i >= n:
                    break
                if val_str[i] == "'":
                    i += 1
                    buf = []
                    while i < n:
                        ch = val_str[i]
                        if ch == "\\" and i + 1 < n:
                            nxt = val_str[i + 1]
                            buf.append({"n": "\n", "r": "\r", "t": "\t"}.get(nxt, nxt))
                            i += 2
                        elif ch == "'" and i + 1 < n and val_str[i + 1] == "'":
                            buf.append("'")
                            i += 2
                        elif ch == "'":
                            i += 1
                            break
                        else:
                            buf.append(ch)
                            i += 1
                    row.append("".join(buf))
                else:
                    start = i
                    while i < n and val_str[i] not in ",)":
                        i += 1
                    tok = val_str[start:i].strip()
                    row.append(None if tok.upper() == "NULL" else tok)
                while i < n and val_str[i] in " \t\r\n":
                    i += 1
                if i < n and val_str[i] == ",":
                    i += 1
                elif i < n and val_str[i] == ")":
                    i += 1
                    break
            rows.append(row)
        else:
            i += 1
    return rows


def extract_table(content, table):
    cols = None
    rows = []
    pattern = re.compile(rf"INSERT INTO `{table}` \(([^)]+)\) VALUES\s*", re.M)
    for m in pattern.finditer(content):
        if cols is None:
            cols = [c.strip().strip("`") for c in m.group(1).split(",")]
        start = m.end()
        i = start
        in_sq = False
        n = len(content)
        while i < n:
            ch = content[i]
            if in_sq:
                if ch == "\\":
                    i += 2
                    continue
                elif ch == "'":
                    if i + 1 < n and content[i + 1] == "'":
                        i += 2
                        continue
                    in_sq = False
            else:
                if ch == "'":
                    in_sq = True
                elif ch == ";":
                    break
            i += 1
        rows.extend(split_values(content[start:i]))
    return cols or [], rows


def clean_text(val):
    if not val:
        return ""
    text = html.unescape(str(val))
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def mysql_ts_to_iso(ts_str):
    if not ts_str:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    raw = str(ts_str).strip()
    try:
        dt = datetime.strptime(raw[:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=BAHRAIN_TZ)
        return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    except ValueError:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def parse_volume(name):
    low = name.lower()
    m = re.search(r"(\d+(?:\.\d+)?)\s*(ml|m|l|ltr|liter|litter|litres|liters|kg|mtrs?|meters?)\b", low)
    if m:
        num = m.group(1)
        unit = m.group(2)
        if unit in ("ml", "m"):
            if unit == "m" and float(num) >= 100 and "roll" in low:
                return f"{num}m"
            return f"{num}ml"
        if unit in ("l", "ltr", "liter", "litter", "litres", "liters"):
            if num == "1.5" or num == "1.50":
                return "1.5L"
            if num == "1.25":
                return "1.25L"
            if num == "2.25":
                return "2.25L"
            return f"{num}L"
        if unit == "kg":
            return f"{num}kg"
        if unit.startswith(("mtr", "meter")):
            return f"{num}m"
    m_size = re.search(r"\b(new\s*born|small|medium|midium|large|xlarge|xl)\b", low)
    if m_size:
        return m_size.group(1).title().replace("Midium", "Medium")
    return "Standard"


def classify_product(name, brand_id, brand_row, b_idx):
    btype = brand_row[b_idx["type"]] if brand_row else None
    low = (name or "").lower()
    if brand_id == "22" or "freez" in low or "sparkl" in low:
        return "sparkling_water"
    if brand_id in ("8", "27", "28") or btype == "Water":
        return "water"
    if btype == "Juice":
        return "soft_drinks"
    if btype == "Cake":
        return "cakes_bakes"
    if btype == "Tissue":
        return "tissue"
    if btype == "Diaper":
        return "baby_care"
    return "water"


def infer_subcategory(category, name):
    low = name.lower()
    if category == "water":
        if any(k in low for k in ("20l", "18.9l", "5 gal", "5l", "gallon", "dispenser")):
            return "dispenser_jars"
        return "bulk_packs"
    if category == "sparkling_water":
        return "sparkling"
    if category == "soft_drinks":
        if any(k in low for k in ("zero", "diet", "light")):
            return "zero_sugar"
        if any(k in low for k in ("7up", "sprite", "citrus", "dew")):
            return "citrus"
        if any(k in low for k in ("strawberry", "shani", "fanta")):
            return "berry_fruit"
        if any(k in low for k in ("cream soda", "dana", "tonic")):
            return "mixers"
        return "cola"
    if category == "cakes_bakes":
        return "pastry_cakes"
    if category == "tissue":
        if any(k in low for k in ("roll", "towel", "maxi", "toilet")):
            return "kitchen_rolls"
        return "facial_tissue"
    if category == "baby_care":
        return "baby_pants" if "pants" in low else "baby_diapers"
    return "bulk_packs"


def parse_address_template(raw_address, state):
    txt = html.unescape(raw_address or "").replace("\r\n", "\n").replace("\r", "\n")
    parts = [p.strip() for p in re.split(r"<br\s*/?>|\n", txt, flags=re.I) if p.strip()]
    flat_no = ""
    house_building = ""
    road_street = ""
    block_no = ""
    leftovers = []

    for part in parts:
        if ":" in part:
            label, val = part.split(":", 1)
            lbl = label.strip().lower()
            v = val.strip()
            if not v or v.lower() in ("none", "nil", "-", "n/a", "null"):
                continue
            if "flat" in lbl or "مسطح" in lbl or "شقة" in lbl:
                flat_no = v
            elif any(k in lbl for k in ("building", "house", "villa", "بناء", "منزل", "فيلا")):
                house_building = v
            elif any(k in lbl for k in ("road", "avenue", "street", "طريق", "شارع")):
                road_street = v
            elif "block" in lbl or "كتلة" in lbl or "مجمع" in lbl:
                if v != "0":
                    block_no = v
            else:
                leftovers.append(part)
        else:
            leftovers.append(part)

    clean_state = clean_text(state) or "Bahrain"
    if block_no and f"block {block_no.lower()}" not in clean_state.lower() and block_no not in clean_state:
        area = f"{clean_state}, Block {block_no}"
    else:
        area = clean_state

    if not any((flat_no, house_building, road_street)) and leftovers:
        house_building = ", ".join(leftovers)

    lines = []
    if flat_no:
        lines.append(f"Flat no: {flat_no}")
    if house_building:
        lines.append(f"House / Building: {house_building}")
    if road_street:
        lines.append(f"Road / Street: {road_street}")
    lines.append(area)
    lines.append(BAHRAIN_COUNTRY)

    street_summary = ", ".join(lines[:-2]) if len(lines) > 2 else area
    return {
        "flatNo": flat_no,
        "houseBuilding": house_building,
        "roadStreet": road_street,
        "area": area,
        "country": BAHRAIN_COUNTRY,
        "city": area,
        "street": street_summary,
        "postalCode": "",
        "formattedInline": ", ".join(lines),
    }


def make_size_label(highlights, name, cat_name, is_bulk):
    hi = clean_text(highlights)
    if hi:
        # Fix common legacy typos for display clarity while preserving intent
        hi = re.sub(r"\bCcarton\b", "Carton", hi, flags=re.I)
        return hi[:80]
    m_pack = re.search(r"(\d+)\s*[xX×]\s*(\d+)", name)
    if m_pack:
        return f"Pack ({m_pack.group(1)} x {m_pack.group(2)})"
    if is_bulk:
        return f"Wholesale Bulk {cat_name or 'Pack'}"
    return f"Single {cat_name or 'Pack'}"


def build_zip_index(zip_path, prefix):
    if not zip_path or not os.path.exists(zip_path):
        return {}
    out = {}
    with zipfile.ZipFile(zip_path, "r") as zf:
        for entry in zf.namelist():
            if entry.endswith("/"):
                continue
            if f"{prefix}/" in entry:
                rel = f"{prefix}/" + entry.split(f"{prefix}/", 1)[1]
                out[rel] = entry
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sql", required=True)
    parser.add_argument("--product-zip", required=True)
    parser.add_argument("--brand-zip", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    with open(args.sql, "r", encoding="utf-8", errors="replace") as f:
        sql = f.read()

    c_cols, c_rows = extract_table(sql, "categories")
    b_cols, b_rows = extract_table(sql, "brands")
    p_cols, p_rows = extract_table(sql, "products")
    s_cols, s_rows = extract_table(sql, "stocks")
    u_cols, u_rows = extract_table(sql, "users")
    a_cols, a_rows = extract_table(sql, "addresses")
    o_cols, o_rows = extract_table(sql, "orders")
    oi_cols, oi_rows = extract_table(sql, "order_items")

    c_idx = {c: i for i, c in enumerate(c_cols)}
    b_idx = {c: i for i, c in enumerate(b_cols)}
    p_idx = {c: i for i, c in enumerate(p_cols)}
    s_idx = {c: i for i, c in enumerate(s_cols)}
    u_idx = {c: i for i, c in enumerate(u_cols)}
    a_idx = {c: i for i, c in enumerate(a_cols)}
    o_idx = {c: i for i, c in enumerate(o_cols)}
    oi_idx = {c: i for i, c in enumerate(oi_cols)}

    cat_names = {r[c_idx["id"]]: clean_text(r[c_idx["name"]]) for r in c_rows}
    b_map = {r[b_idx["id"]]: r for r in b_rows}
    p_map = {r[p_idx["id"]]: r for r in p_rows}
    s_map = {r[s_idx["id"]]: r for r in s_rows}

    prod_zip_idx = build_zip_index(args.product_zip, "product")
    brand_zip_idx = build_zip_index(args.brand_zip, "brand")

    # Identify active, non-deleted, in-stock products (1:1 with active stock row)
    active_stocks = {}
    for sr in s_rows:
        pid = sr[s_idx["product_id"]]
        qty = float(sr[s_idx["available_qty"]] or 0)
        if qty <= 0:
            continue
        pr = p_map.get(pid)
        if not pr or pr[p_idx["deleted_at"]] is not None:
            continue
        active_stocks[pid] = sr

    # Count 2025-2026 orders per stock_id to mark featured & best sellers accurately
    customer_sql_rows = [r for r in u_rows if r[u_idx["role_id"]] is None]
    customer_sql_ids = set(r[u_idx["id"]] for r in customer_sql_rows)

    orders_2526 = [
        r for r in o_rows
        if (r[o_idx["created_at"]] or "").startswith(("2025-", "2026-"))
        and r[o_idx["customer_id"]] in customer_sql_ids
    ]
    orders_2526_ids = set(r[o_idx["id"]] for r in orders_2526)
    items_by_oid = defaultdict(list)
    stock_order_count = Counter()
    for it in oi_rows:
        oid = it[oi_idx["order_id"]]
        if oid in orders_2526_ids:
            items_by_oid[oid].append(it)
            sid = it[oi_idx["stock_id"]]
            if sid:
                stock_order_count[sid] += 1

    # Track pre-2025 ordered customer IDs for metadata flag
    pre2025_cust_ids = set(
        r[o_idx["customer_id"]] for r in o_rows
        if not (r[o_idx["created_at"]] or "").startswith(("2025-", "2026-"))
        and r[o_idx["customer_id"]] in customer_sql_ids
    )

    # Group active products by (category, normalizedName) to merge 15 retail+bulk pairs
    grouped = defaultdict(list)
    used_brands = {}
    for pid in sorted(active_stocks.keys(), key=int):
        pr = p_map[pid]
        sr = active_stocks[pid]
        name = clean_text(pr[p_idx["name"]])
        bid = pr[p_idx["brand_id"]]
        br = b_map.get(bid)
        cat = classify_product(name, bid, br, b_idx)
        norm_name = " ".join(name.lower().split())
        grouped[(cat, norm_name)].append((pid, pr, sr, bid, br))

        if br:
            b_name = clean_text(br[b_idx["name"]])
            b_ar = clean_text(br[b_idx["locale_name"]]) or b_name
            b_img = clean_text(br[b_idx["image"]])
            key = (cat, b_name.lower())
            if key not in used_brands:
                used_brands[key] = {
                    "id": b_name,
                    "legacyBrandId": bid,
                    "category": cat,
                    "enName": b_name,
                    "arName": b_ar,
                    "legacyImagePath": b_img if b_img in brand_zip_idx else None,
                }
        elif bid in MISSING_BRAND_FALLBACKS:
            fb = MISSING_BRAND_FALLBACKS[bid]
            key = (cat, fb["name"].lower())
            if key not in used_brands:
                used_brands[key] = {
                    "id": fb["name"],
                    "legacyBrandId": bid,
                    "category": fb["category"],
                    "enName": fb["name"],
                    "arName": fb["nameAr"],
                    "legacyImagePath": None,
                }

    # Build brands array with clean subtitles and accent colors
    brands_out = []
    for idx, b in enumerate(
        sorted(used_brands.values(), key=lambda x: (x["category"], x["enName"].lower()))
    ):
        cat = b["category"]
        if cat == "water":
            sub_en, sub_ar = "Pure Bottled Water", "مياه شرب نقية"
        elif cat == "sparkling_water":
            sub_en, sub_ar = "Sparkling Beverages", "مياه ومشروبات فوارة"
        elif cat == "soft_drinks":
            sub_en, sub_ar = "Chilled Softdrinks", "مشروبات غازية باردة"
        elif cat == "cakes_bakes":
            sub_en, sub_ar = "Fresh Cakes & Pastries", "كيك ومخبوزات طازجة"
        elif cat == "tissue":
            sub_en, sub_ar = "Tissues & Paper Rolls", "مناديل ورولات ورقية"
        else:
            sub_en, sub_ar = "Baby Care Essentials", "مستلزمات العناية بالطفل"
        fb_color = next(
            (v["accentColor"] for v in MISSING_BRAND_FALLBACKS.values() if v["name"].lower() == b["enName"].lower()),
            BRAND_COLOR_PALETTE[idx % len(BRAND_COLOR_PALETTE)],
        )
        brands_out.append({
            "id": b["id"],
            "category": cat,
            "enName": b["enName"],
            "arName": b["arName"],
            "subtitleEn": sub_en,
            "subtitleAr": sub_ar,
            "accentColor": fb_color,
            "legacyImagePath": b["legacyImagePath"],
            "active": True,
            "sortOrder": idx + 1,
        })

    # Build merged products (162 cards) & stock_id -> (productId, variationId, brand, volume, sizeLabel, category, legacyImagePath)
    products_out = []
    stock_to_meta = {}
    missing_product_images = 0
    baby_care_sample_img = None

    for (cat, _), entries in sorted(
        grouped.items(),
        key=lambda kv: (kv[0][0], int(kv[1][0][0])),
    ):
        # Sort retail (lower price) first so variations[0] is the default single pack
        entries_sorted = sorted(
            entries,
            key=lambda e: (float(e[2][s_idx["selling_price"]] or e[2][s_idx["price"]] or 0), int(e[0])),
        )
        primary_pid, primary_pr, _, primary_bid, primary_br = entries_sorted[0]
        primary_name = clean_text(primary_pr[p_idx["name"]])
        primary_ar = clean_text(primary_pr[p_idx["locale_name"]]) or primary_name
        primary_img = clean_text(primary_pr[p_idx["image"]])
        if primary_img not in prod_zip_idx:
            missing_product_images += 1
        if cat == "baby_care" and not baby_care_sample_img and primary_img in prod_zip_idx:
            baby_care_sample_img = primary_img

        brand_name = (
            clean_text(primary_br[b_idx["name"]])
            if primary_br
            else MISSING_BRAND_FALLBACKS.get(primary_bid, {}).get("name", "Anosh")
        )
        doc_id = f"leg-prod-{primary_pid}"
        sub_cat = infer_subcategory(cat, primary_name)
        desc_parts = [clean_text(primary_pr[p_idx["description"]]), clean_text(primary_pr[p_idx["locale_description"]])]
        description = desc_parts[0] or clean_text(primary_pr[p_idx["highlights"]]) or f"{primary_name} delivered within 12 hours in Bahrain."
        tagline = clean_text(primary_pr[p_idx["highlights"]]) or f"{brand_name} — fast doorstep delivery in Bahrain"

        variations = []
        highlights_list = []
        total_orders_for_prod = 0

        for idx_v, (pid, pr, sr, bid, br) in enumerate(entries_sorted):
            sid = sr[s_idx["id"]]
            total_orders_for_prod += stock_order_count.get(sid, 0)
            p_name = clean_text(pr[p_idx["name"]])
            hi = clean_text(pr[p_idx["highlights"]])
            if hi and hi not in highlights_list:
                highlights_list.append(hi)
            raw_price = float(sr[s_idx["selling_price"]] or sr[s_idx["price"]] or 0)
            price = round(raw_price, 3)
            qty = max(0, int(round(float(sr[s_idx["available_qty"]] or 0))))
            sku = clean_text(pr[p_idx["code"]]) or f"LEG-{pid}"
            volume = parse_volume(p_name)
            pack_type = cat_names.get(pr[p_idx["category_id"]], "Pack")
            is_bulk = idx_v > 0 or ("buy " in hi.lower())
            size_label = make_size_label(hi, p_name, pack_type, is_bulk)
            v_brand = (
                clean_text(br[b_idx["name"]])
                if br
                else MISSING_BRAND_FALLBACKS.get(bid, {}).get("name", brand_name)
            )
            var_id = f"leg-var-{sid}"
            variations.append({
                "id": var_id,
                "brand": v_brand,
                "volume": volume,
                "sizeLabel": size_label,
                "price": price,
                "stock": qty,
                "sku": sku,
            })
            v_img = clean_text(pr[p_idx["image"]])
            stock_to_meta[sid] = {
                "productId": doc_id,
                "variationId": var_id,
                "brand": v_brand,
                "volume": volume,
                "sizeLabel": size_label,
                "category": cat,
                "legacyImagePath": v_img if v_img in prod_zip_idx else None,
            }

        badge = None
        if len(variations) > 1:
            badge = "BULK OPTION"
        elif "free" in tagline.lower():
            badge = "OFFER"

        products_out.append({
            "id": doc_id,
            "legacyProductIds": [e[0] for e in entries_sorted],
            "name": primary_name,
            "nameAr": primary_ar,
            "nameArAuto": False,
            "tagline": tagline[:140],
            "category": cat,
            "subCategory": sub_cat,
            "description": description,
            "highlights": highlights_list[:5],
            "imageKey": CATEGORY_IMAGE_KEY.get(cat, "product-water-20l"),
            "legacyImagePath": primary_img if primary_img in prod_zip_idx else None,
            "rating": 4.8,
            "isFeatured": False,
            "isBestSeller": False,
            "badgeText": badge,
            "defaultVariationId": variations[0]["id"],
            "variations": variations,
            "_orderScore": total_orders_for_prod,
            "createdAt": mysql_ts_to_iso(primary_pr[p_idx["created_at"]]),
            "updatedAt": mysql_ts_to_iso(primary_pr[p_idx["updated_at"]]),
        })

    # Mark top ordered items as featured/best sellers
    by_popularity = sorted(products_out, key=lambda p: p["_orderScore"], reverse=True)
    for rank, prod in enumerate(by_popularity):
        if rank < 24 and prod["_orderScore"] > 0:
            prod["isFeatured"] = True
        if rank < 16 and prod["_orderScore"] > 0:
            prod["isBestSeller"] = True
            if not prod["badgeText"]:
                prod["badgeText"] = "BEST SELLER"
    # Guarantee every active category has at least 2 featured items for rich browsing
    for cat in ("water", "sparkling_water", "soft_drinks", "cakes_bakes", "tissue", "baby_care"):
        cat_prods = [p for p in products_out if p["category"] == cat]
        if sum(1 for p in cat_prods if p["isFeatured"]) < 2:
            for p in cat_prods[:2]:
                p["isFeatured"] = True
    for prod in products_out:
        prod.pop("_orderScore", None)

    # Deduplicate customer SQL rows by lowercased email
    rows_by_email = defaultdict(list)
    for r in customer_sql_rows:
        email = (r[u_idx["email"]] or "").strip().lower()
        if not email:
            continue
        rows_by_email[email].append(r)

    addrs_by_cid = defaultdict(list)
    for ar in a_rows:
        cid = ar[a_idx["customer_id"]]
        if cid in customer_sql_ids:
            addrs_by_cid[cid].append(ar)

    users_out = []
    sql_uid_to_canonical_uid = {}
    uid_to_user_out = {}

    for email, rows in sorted(rows_by_email.items()):
        # Prefer row with latest updated_at, then non-empty mobile, then highest id
        rows_sorted = sorted(
            rows,
            key=lambda r: (
                r[u_idx["updated_at"]] or "",
                1 if (r[u_idx["mobile"]] or "").strip() else 0,
                int(r[u_idx["id"]]),
            ),
            reverse=True,
        )
        primary = rows_sorted[0]
        primary_id = primary[u_idx["id"]]
        canonical_uid = f"leg-u-{primary_id}"
        for r in rows:
            sql_uid_to_canonical_uid[r[u_idx["id"]]] = canonical_uid

        raw_pw = str(primary[u_idx["password"]] or "")
        bcrypt_hash = ("$2a$" + raw_pw[4:]) if raw_pw.startswith("$2y$") else raw_pw
        full_name = clean_text(primary[u_idx["name"]]) or "Anosh Customer"
        phone = ""
        for r in rows_sorted:
            cand = clean_text(r[u_idx["mobile"]])
            if cand:
                phone = cand
                break

        # Collect & deduplicate addresses across merged duplicate SQL user rows
        dedup_addrs = []
        seen_addr_keys = set()
        raw_addrs = []
        for r in rows_sorted:
            raw_addrs.extend(addrs_by_cid.get(r[u_idx["id"]], []))
        raw_addrs.sort(key=lambda a: a[a_idx["updated_at"]] or "", reverse=True)

        for ar in raw_addrs:
            parsed = parse_address_template(ar[a_idx["address"]], ar[a_idx["state"]])
            dedup_key = (
                parsed["flatNo"].lower(),
                parsed["houseBuilding"].lower(),
                parsed["roadStreet"].lower(),
                parsed["area"].lower(),
            )
            if dedup_key in seen_addr_keys:
                continue
            seen_addr_keys.add(dedup_key)
            lat = None
            lng = None
            try:
                if ar[a_idx["latitude"]] is not None:
                    v = float(ar[a_idx["latitude"]])
                    if -90 <= v <= 90 and v != 0:
                        lat = v
                if ar[a_idx["longitude"]] is not None:
                    v = float(ar[a_idx["longitude"]])
                    if -180 <= v <= 180 and v != 0:
                        lng = v
            except ValueError:
                pass
            label = clean_text(ar[a_idx["identifier"]]) or "Home"
            if len(label) > 24:
                label = "Home"
            dedup_addrs.append({
                "id": f"leg-addr-{ar[a_idx['id']]}",
                "userId": canonical_uid,
                "label": label,
                "flatNo": parsed["flatNo"],
                "houseBuilding": parsed["houseBuilding"],
                "roadStreet": parsed["roadStreet"],
                "area": parsed["area"],
                "country": parsed["country"],
                "recipientName": clean_text(ar[a_idx["name"]]) or full_name,
                "phone": clean_text(ar[a_idx["mobile"]]) or phone,
                "street": parsed["street"],
                "landmark": "",
                "city": parsed["city"],
                "postalCode": "",
                "latitude": lat,
                "longitude": lng,
                "isDefault": len(dedup_addrs) == 0,
                "_inline": parsed["formattedInline"],
            })

        default_city = dedup_addrs[0]["city"] if dedup_addrs else "Bahrain"
        addr_summary = dedup_addrs[0]["_inline"] if dedup_addrs else "Legacy customer account"
        for da in dedup_addrs:
            da.pop("_inline", None)

        has_pre2025 = any(r[u_idx["id"]] in pre2025_cust_ids for r in rows)
        u_doc = {
            "uid": canonical_uid,
            "legacySqlUserIds": [r[u_idx["id"]] for r in rows],
            "email": email,
            "emailLower": email,
            "emailVerified": str(primary[u_idx["email_verified"]] or "") == "1",
            "fullName": full_name,
            "fullNameLower": full_name.lower(),
            "phone": phone,
            "city": default_city,
            "addressSummary": addr_summary,
            "role": "customer",
            "notificationsEnabled": True,
            "hasLegacyOrders": has_pre2025,
            "ordersCount": 0,
            "totalSpend": 0.0,
            "lastOrderNumber": "",
            "createdAt": mysql_ts_to_iso(min((r[u_idx["created_at"]] or "") for r in rows)),
            "updatedAt": mysql_ts_to_iso(primary[u_idx["updated_at"]]),
            "bcryptHash": bcrypt_hash if bcrypt_hash.startswith("$2a$") else None,
            "addresses": dedup_addrs,
        }
        users_out.append(u_doc)
        uid_to_user_out[canonical_uid] = u_doc

    # Build 2025-2026 customer orders (2,025 orders)
    orders_out = []
    status_counter = Counter()
    rev_by_cat = defaultdict(float)
    total_revenue = 0.0
    non_cancelled_orders = 0
    delivered_orders = 0
    cancelled_orders = 0
    free_delivery_orders = 0

    for ord_row in sorted(orders_2526, key=lambda r: int(r[o_idx["id"]])):
        oid = ord_row[o_idx["id"]]
        sql_cid = ord_row[o_idx["customer_id"]]
        canon_uid = sql_uid_to_canonical_uid.get(sql_cid)
        if not canon_uid:
            continue
        user_ref = uid_to_user_out[canon_uid]
        created_raw = str(ord_row[o_idx["created_at"]] or "")
        year = created_raw[:4] if len(created_raw) >= 4 and created_raw[:4].isdigit() else "2026"
        order_number = f"AN-{year}-{oid}"
        created_iso = mysql_ts_to_iso(created_raw)
        updated_iso = mysql_ts_to_iso(ord_row[o_idx["updated_at"]] or created_raw)

        parsed_addr = parse_address_template(
            ord_row[o_idx["customer_address"]],
            ord_row[o_idx["customer_state"]],
        )
        cust_name = clean_text(ord_row[o_idx["customer_name"]]) or user_ref["fullName"]
        cust_phone = clean_text(ord_row[o_idx["customer_mobile"]]) or user_ref["phone"]

        raw_items = items_by_oid.get(oid, [])
        mapped_items = []
        raw_status = raw_items[0][oi_idx["status"]] if raw_items else "Order Delivered"
        status = STATUS_MAP.get(raw_status, "delivered")
        status_counter[status] += 1

        order_subtotal = 0.0
        for it in raw_items:
            sid = str(it[oi_idx["stock_id"]] or "")
            qty = max(1, int(round(float(it[oi_idx["qty"]] or 1))))
            unit_price = round(float(it[oi_idx["amount"]] or 0), 3)
            line_total = round(float(it[oi_idx["total"]] or (unit_price * qty)), 3)
            order_subtotal += line_total

            desc = clean_text(it[oi_idx["description"]]) or "Legacy Product"
            meta = stock_to_meta.get(sid)
            if meta:
                mapped_items.append({
                    "productId": meta["productId"],
                    "productName": desc,
                    "category": meta["category"],
                    "imageKey": CATEGORY_IMAGE_KEY.get(meta["category"], "product-water-20l"),
                    "legacyImagePath": meta["legacyImagePath"],
                    "variationId": meta["variationId"],
                    "brand": meta["brand"],
                    "volume": meta["volume"],
                    "sizeLabel": meta["sizeLabel"],
                    "unitPrice": unit_price,
                    "quantity": qty,
                })
            else:
                sr = s_map.get(sid)
                pid = sr[s_idx["product_id"]] if sr else sid
                pr = p_map.get(pid) if sr else None
                bid = pr[p_idx["brand_id"]] if pr else ""
                br = b_map.get(bid)
                inferred_cat = classify_product(desc, bid, br, b_idx) if pr else "water"
                brand_fb = (
                    clean_text(br[b_idx["name"]])
                    if br
                    else MISSING_BRAND_FALLBACKS.get(bid, {}).get("name", "Anosh")
                )
                it_img = clean_text(it[oi_idx["image"]])
                mapped_items.append({
                    "productId": f"leg-prod-archived-{pid}",
                    "productName": desc,
                    "category": inferred_cat,
                    "imageKey": CATEGORY_IMAGE_KEY.get(inferred_cat, "product-water-20l"),
                    "legacyImagePath": it_img if it_img in prod_zip_idx else None,
                    "variationId": f"leg-var-archived-{sid or it[oi_idx['id']]}",
                    "brand": brand_fb,
                    "volume": parse_volume(desc),
                    "sizeLabel": "Legacy Pack",
                    "unitPrice": unit_price,
                    "quantity": qty,
                })

        order_subtotal = round(order_subtotal, 3)
        order_total = order_subtotal

        addr_obj = {
            "id": f"leg-ord-addr-{oid}",
            "userId": canon_uid,
            "label": "Delivery",
            "flatNo": parsed_addr["flatNo"],
            "houseBuilding": parsed_addr["houseBuilding"],
            "roadStreet": parsed_addr["roadStreet"],
            "area": parsed_addr["area"],
            "country": parsed_addr["country"],
            "recipientName": cust_name,
            "phone": cust_phone,
            "street": parsed_addr["street"],
            "landmark": "",
            "city": parsed_addr["city"],
            "postalCode": "",
            "isDefault": False,
        }

        orders_out.append({
            "id": f"legacy-ord-{oid}",
            "legacyOrderId": str(oid),
            "migratedFromLegacy": True,
            "orderNumber": order_number,
            "userId": canon_uid,
            "customerId": canon_uid,
            "customerName": cust_name,
            "customerEmail": user_ref["email"],
            "customerPhone": cust_phone,
            "deliveryNotes": clean_text(ord_row[o_idx["note"]]) or None,
            "deliverySpeed": "standard",
            "address": addr_obj,
            "city": parsed_addr["city"],
            "addressLine": parsed_addr["formattedInline"],
            "items": mapped_items,
            "paymentMethod": "cash_on_delivery",
            "subtotal": order_subtotal,
            "deliveryFee": 0,
            "discount": 0,
            "firstOrderDiscount": 0,
            "total": order_total,
            "status": status,
            "estimatedDelivery": "Delivered" if status == "delivered" else "Within 12 hours",
            "deliveryWindow": "Delivered" if status == "delivered" else "Within 12 hours",
            "courierName": "Anosh Dispatch",
            "courierPhone": "+973 3925 5091",
            "createdAt": created_iso,
            "updatedAt": updated_iso,
            "timeline": [
                {
                    "status": status,
                    "title": status.replace("_", " ").title(),
                    "description": "Migrated from legacy Anosh system.",
                    "timestamp": updated_iso,
                }
            ],
        })

        if status not in ("cancelled", "rejected"):
            non_cancelled_orders += 1
            total_revenue += order_total
            free_delivery_orders += 1
            user_ref["ordersCount"] += 1
            user_ref["totalSpend"] = round(user_ref["totalSpend"] + order_total, 3)
            user_ref["lastOrderNumber"] = order_number
            for mi in mapped_items:
                rev_by_cat[mi["category"]] += mi["unitPrice"] * mi["quantity"]
        else:
            cancelled_orders += 1
        if status == "delivered":
            delivered_orders += 1

    categories_out = [
        {"id": "water", "nameEn": "Water", "nameAr": "مياه", "imageKey": "product-water-20l", "accentHex": "#9E1B2A", "active": True, "sortOrder": 1},
        {"id": "sparkling_water", "nameEn": "Sparkling Water", "nameAr": "مياه فوارة", "imageKey": "product-water-sparkling", "accentHex": "#0284C7", "active": True, "sortOrder": 2},
        {"id": "soft_drinks", "nameEn": "Softdrinks", "nameAr": "مشروبات غازية", "imageKey": "product-soda-cola", "accentHex": "#D62839", "active": True, "sortOrder": 3},
        {"id": "cakes_bakes", "nameEn": "Cakes & Bakes", "nameAr": "كيك ومخبوزات", "imageKey": "product-cakes-bakes", "accentHex": "#B91C2E", "active": True, "sortOrder": 4},
        {"id": "tissue", "nameEn": "Tissue", "nameAr": "مناديل", "imageKey": "product-tissue", "accentHex": "#0284C7", "active": True, "sortOrder": 5},
        {"id": "baby_care", "nameEn": "Baby Care", "nameAr": "العناية بالطفل", "imageKey": "product-tissue", "legacyImagePath": baby_care_sample_img, "accentHex": "#0EA5E9", "active": True, "sortOrder": 6},
        {"id": "still_water", "nameEn": "Still Water", "nameAr": "مياه طبيعية", "imageKey": "product-water-1l", "accentHex": "#0E3B66", "active": False, "sortOrder": 7},
        {"id": "juices", "nameEn": "Juices", "nameAr": "عصائر", "imageKey": "product-soda-orange", "accentHex": "#0369A1", "active": False, "sortOrder": 8},
        {"id": "offers", "nameEn": "Anosh Offers", "nameAr": "عروض أنوش", "imageKey": "product-anosh-offer", "accentHex": "#9E1B2A", "active": False, "sortOrder": 9},
    ]

    max_legacy_oid = max((int(o["legacyOrderId"]) for o in orders_out), default=10909)
    analytics_out = {
        "totalOrders": len(orders_out),
        "nonCancelledOrders": non_cancelled_orders,
        "deliveredOrders": delivered_orders,
        "cancelledOrders": cancelled_orders,
        "totalRevenue": round(total_revenue, 3),
        "freeDeliveryOrders": free_delivery_orders,
        "totalCustomers": len(users_out),
        "revenueByCategory": {k: round(v, 3) for k, v in rev_by_cat.items()},
    }

    payload = {
        "categories": categories_out,
        "brands": brands_out,
        "products": products_out,
        "users": users_out,
        "orders": orders_out,
        "analytics": analytics_out,
        "minOrderCounterSeq": max(11000, max_legacy_oid + 100),
        "productZipEntries": prod_zip_idx,
        "brandZipEntries": brand_zip_idx,
    }

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False)

    cat_counts = Counter(p["category"] for p in products_out)
    total_vars = sum(len(p["variations"]) for p in products_out)
    total_addrs = sum(len(u["addresses"]) for u in users_out)
    valid_hashes = sum(1 for u in users_out if u["bcryptHash"])
    brand_imgs = sum(1 for b in brands_out if b["legacyImagePath"])
    prod_imgs = sum(1 for p in products_out if p["legacyImagePath"])

    print(json.dumps({
        "ok": True,
        "categories": len(categories_out),
        "brands": len(brands_out),
        "brandImagesMatched": brand_imgs,
        "products": len(products_out),
        "variations": total_vars,
        "productImagesMatched": prod_imgs,
        "missingProductImages": missing_product_images,
        "productsByCategory": dict(cat_counts),
        "users": len(users_out),
        "validBcryptHashes": valid_hashes,
        "addresses": total_addrs,
        "orders": len(orders_out),
        "ordersByStatus": dict(status_counter),
        "analytics": analytics_out,
        "minOrderCounterSeq": payload["minOrderCounterSeq"],
    }, indent=2))


if __name__ == "__main__":
    main()
