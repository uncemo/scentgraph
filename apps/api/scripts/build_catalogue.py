#!/usr/bin/env python3
"""Build the ScentGraph perfume catalogue from the Decant "showcase" dump.

Source: https://codeberg.org/decant/pages  (Fragrantica-derived; see
data/catalogue/README.md for provenance and licence caveats).

Reads two SQLite files (perfumes.db, perfumes_cold.db) and writes JSONL files
ready for import into the ScentGraph Postgres schema:

    houses.jsonl         {name, slug}
    perfumes.jsonl       {house_slug, name, year, concentration, gender, image_url,
                          description, accords, rating, rating_count, source, search_name}
    notes.jsonl          {name, family}
    perfume_notes.jsonl  {house_slug, perfume_name, note, position}
    stats.json           counts / coverage used by the README

Usage (stdlib only; safe to run with `python -I`):

    python -I apps/api/scripts/build_catalogue.py --raw-dir <dir> [--download] [--out data/catalogue]

With --download the two .db.gz files are fetched into --raw-dir if missing.
The script never executes anything from the raw directory; it only opens the
SQLite files read-only.
"""

from __future__ import annotations

import argparse
import gzip
import json
import re
import shutil
import sqlite3
import sys
import unicodedata
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

SOURCE_BASE = "https://codeberg.org/decant/pages/raw/branch/pages/"
RAW_FILES = ("perfumes.db.gz", "perfumes_cold.db.gz")

YEAR_MIN, YEAR_MAX = 1800, 2026
MAX_ACCORDS = 8

# Fragrantica tier ids in perfume_notes.tier  (3 = flat list, exclusive with 0-2)
TIER_POSITION = {0: "top", 1: "heart", 2: "base", 3: "heart"}
GENDER_MAP = {"male": "masculine", "female": "feminine", "unisex": "unisex"}

# Order matters: the first matching pattern wins.  Patterns are matched against
# the perfume *name* (lower-cased) only; we never strip the suffix from the name
# because the dataset keeps e.g. "Sauvage" and "Sauvage Eau de Parfum" as two
# different products.
CONCENTRATION_RULES = [
    (re.compile(r"\bextrait\b|\bextracto\b|\bestratto\b"), "Extrait"),
    (re.compile(r"\beau de toilette\b|\bedt\b"), "EDT"),
    (re.compile(r"\beau de parfum\b|\bedp\b|\beau de perfume\b"), "EDP"),
    (re.compile(r"\beau de cologne\b|\bcologne\b|\bcolonia\b|\bkolonya\b"), "Cologne"),
    (re.compile(r"\bparfum\b|\bprofumo\b|\bpure perfume\b"), "Parfum"),
]
# Product types that are not a spray concentration even if the name says "Parfum".
NOT_A_CONCENTRATION = re.compile(r"\b(huile|oil|mist|hair|body|deodorant|shower|lotion|cream|soap|candle|roll-on|solid)\b")

# Fragrantica note names -> seed note names, so the seed's 50 perfumes and the
# catalogue share one `notes` row for the same ingredient.
NOTE_ALIASES = {
    "agarwood (oud)": "oud",
    "black currant": "blackcurrant",
    "mandarin orange": "mandarin",
    "lavender extract": "lavender",
    "ambrette (musk mallow)": "ambrette",
    "lily of the valley": "lily-of-the-valley",
    "ylang ylang": "ylang-ylang",
    "tonka": "tonka bean",
}

# Coarse note families.  First match wins, so put the more specific words first.
FAMILY_RULES = [
    ("leather", r"leather|suede|birch tar"),
    # early floral override so "orange blossom", "honeysuckle", "iris" are not
    # swallowed by the citrus / gourmand / powdery rules (matches the seed's families)
    ("floral", r"blossom|flower|fleur|honeysuckle|\biris\b|orris|violet\b(?! leaf)"),
    ("woody", r"vetiver|vetyver"),
    ("resinous", r"incense|frankincense|olibanum|myrrh|resin|elemi|styrax|opoponax|benzoin|copal|balsam|labdanum|cistus|breu|choya|loban|copaiba|copahu|mastic|lentisque|galbanum|dragon's blood|peru balsam|tolu"),
    ("amber", r"\bamber|ambergris|ambroxan|ambrox|ambrofix|orcanox|ambrarome|ambrocenide|cetalox|oriental"),
    ("musky", r"musk|cashmeran|skin|civet|castoreum|hyrax|animal|costus|helvetolide|muscone|muscenone|galaxolide|habanolide|ambrette|ambrettolide|exaltolide"),
    ("gourmand", r"vanill|caramel|chocolate|cacao|cocoa|praline|honey|sugar|cream|cake|coffee|tonka|milk|toffee|candy|marshmallow|biscuit|cookie|pastr|nougat|fudge|butter|liquor|liqueur|\brum\b|whisk|cognac|bourbon|almond|hazelnut|pistachio|\bnuts?\b|licorice|liquorice|marzipan|\bpie\b|syrup|gingerbread|meringue|custard|dulce|coumarin|beeswax|sweet notes|raisin|sesame|wheat|bread|barley|\boat|malt|cereal|bran\b|popcorn|maple|cola|macaron|bubble gum|cappuccino|espresso|brulee|br\u00fbl\u00e9e|macadamia|loukhoum|frosting|pumpkin|maltol|lacton|amaretto|champagne|wine|\bgin\b|vodka|brandy|tequila|mojito|bellini|limoncello|sake|beer|cider|boozy|alcohol|sherry|\bport\b|soda|lemonade|frangelico|kahlua|tiramisu|waffle|donut|doughnut|pudding|mousse|ice cream|sorbet|sweets|jam\b|jelly|chestnut|walnut|peanut|cashew|pecan"),
    ("spicy", r"pepper|cardamom|cinnamon|clove|nutmeg|saffron|ginger|cumin|spice|spicy|anise|\banis\b|coriander|curry|turmeric|caraway|fennel|pimento|allspice|\bmace\b|chili|chilli|paprika|peppercorn|cassia|timur|fenugreek|chai|sichuan|szechuan|wasabi|horseradish|mustard|cubeb|grains of paradise|tamarind"),
    ("citrus", r"lemon|bergamot|orange\b|citrus|\blime\b|grapefruit|mandarin|tangerine|yuzu|neroli|petitgrain|citron|pomelo|kumquat|clementine|lemongrass|verbena|bitter orange|blood orange|calamansi|kaffir|hesperid|chinotto|cedrat|bigarade|litsea|sudachi|finger lime"),
    ("aquatic", r"\bsea\b|marine|aquatic|water\b|ozon|salt|ocean|seaweed|algae|rain|driftwood|watery|\baqua\b|lagoon|wave|surf|calone|cascalone|caviar|\bdew|oyster|shell"),
    ("green", r"green|leaf|leaves|grass|moss|\bfig\b|tea\b|ivy|stem|bamboo|tomato|cucumber|\bhay\b|fern|shiso|artemisia|wormwood|\bmate\b|clover|hemp|cannabis|petrichor|earth|soil|mushroom|truffle|cactus|olive|aloe|buchu|celery|gentian|watercress|agave|lichen|nettle|pandanus|vine\b|evernyl|geosmin|poplar|rhubarb|sap\b|chlorophyll|violet leaf|lentil|pea\b"),
    ("aromatic", r"lavender|sage|rosemary|basil|thyme|\bmint\b|mint$|herb|aromatic|oregano|tarragon|dill|marjoram|eucalyptus|camphor|bay leaf|laurel|myrtle|chamomile|absinthe|angelica|lavandin|savory|lovage|\bpine\b|\bfir\b|cypress|spruce|juniper|hinoki|conifer|davana|palmarosa|calamus|west indian bay|valerian|ginseng|clary|hyssop|menthol|tea tree|yerba|verveine|lemon balm|melissa|everlasting"),
    ("powdery", r"powder|heliotrope|mimosa|aldehyd|rice|talc|cosmetic|makeup|lipstick|carrot seed|carrot"),
    ("fruity", r"fruit|apple|\bpear\b|peach|plum|berry|berries|cherry|pineapple|melon|mango|coconut|banana|apricot|\bgrapes?\b|lychee|litchi|passion|papaya|guava|pomegranate|quince|kiwi|raspberry|strawberry|cassis|currant|\bdates?\b|nectarine|mirabelle|persimmon|cranberry|blueberry|blackberry|gooseberry|elderberry|mulberry|cloudberry|juice|nectar|loquat|jackfruit|durian|dragon fruit|starfruit|grenadine|colada|pi\u00f1a|punch|smoothie|sangria|daiquiri|watermelon|cantaloupe|physalis|acai|goji|yuzu|bergamote"),
    ("floral", r"rose|jasmin|tuberose|gardenia|peony|freesia|lily|orchid|magnolia|ylang|blossom|flower|floral|narcissus|daffodil|hyacinth|hiacynth|carnation|geranium|lilac|wisteria|frangipani|plumeria|tiare|champaca|osmanthus|honeysuckle|jonquil|cyclamen|lotus|petal|bouquet|camellia|daisy|marigold|chrysanthemum|dahlia|hibiscus|sweet pea|immortelle|poppy|primrose|azalea|bluebell|linden|acacia|cassie|boronia|datura|elder|hawthorn|hellebore|anemone|gorse|broom|rosebud|hedione|tulip|amaryllis|liatris|heather|hortensia|nasturtium|stephanotis|rhododendron|mignonette|oleander|pelargonium|locust|monoi|amyl salicylate|paradisone|indole|ac\u00e1cia|lavender flower|buddleia|freesia|jasmine|gardenia|edelweiss|alyssum|begonia|calla|clematis|cosmos|foxglove|gerbera|iris\b|lavandula|lantana|nerium|protea|ranunculus|snowdrop|verbena flower|wallflower|wild flowers|wildflower|zinnia|ylang-ylang"),
    ("woody", r"wood|cedar|sandal|oud|agarwood|guaiac|patchouli|\boak\b|teak|ebony|rosewood|birch|mahogany|cypriol|nagarmotha|papyrus|bark|\broots?\b|palo santo|balsa|iso e super|amyris|akigalawood|timber|sawdust|smoke|smoky|tobacco|cade|priprioca|sequoia|\bash\b|mahonial|thuja|hemlock|cabreuva|massoia|karo|peat|lorenox|mugane|cashmere|javanol|norlimbanol|timbersilk|vetyver|bois|holz|charcoal|burnt|tar\b|pine needle|guaiacwood|redwood|elm|beech|maple wood|walnut wood|ironwood|boxwood|camphorwood|gaiac"),
    ("fresh", r"fresh|\bice\b|snow|cold|\bair\b|breeze|wind|clean|soap|laundry|cotton|linen|white musk|aldehydes|metallic|mineral|solar|\bsand\b|concrete|stone|chalk|ozone|frost|glacial|crisp"),
]
FAMILY_RULES = [(fam, re.compile(pat)) for fam, pat in FAMILY_RULES]

# Seed houses/perfumes, used only for the compatibility report.
SEED_SQL = Path(__file__).resolve().parents[3] / "supabase" / "seed.sql"


# --------------------------------------------------------------------------- helpers

def nfc(s: str | None) -> str | None:
    if s is None:
        return None
    s = unicodedata.normalize("NFC", str(s))
    s = s.replace("’", "'").replace("‘", "'").replace(" ", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s or None


TRANSLIT = str.maketrans({"ß": "ss", "ø": "o", "Ø": "O", "œ": "oe", "Œ": "OE", "æ": "ae", "Æ": "AE",
                          "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ð": "d", "þ": "th", "ı": "i"})


def strip_accents(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.translate(TRANSLIT))
    return "".join(c for c in s if not unicodedata.combining(c))


def slugify(s: str) -> str:
    s = strip_accents(s).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "unknown"


def search_name(house: str, name: str) -> str:
    s = strip_accents(f"{house} {name}").lower()
    s = re.sub(r"\bn[°º]\s*", "no ", s)
    return re.sub(r"\s+", " ", s).strip()


def smart_title_house(name: str) -> str:
    """Title-case ALL-CAPS house names like 'ALREHAB PERFUMES', but leave
    acronyms ('MAC', 'AXE', 'BLK DNM', 'DSQUARED²') alone."""
    if name != name.upper() or name == name.lower():
        return name
    tokens = [t for t in re.split(r"[\s\-]+", name) if any(ch.isalpha() for ch in t)]
    if len(tokens) < 2 or any(len(re.sub(r"[^A-Za-zÀ-ÿ]", "", t)) < 4 for t in tokens):
        return name
    return " ".join(w if w in ("&", "+") else w[:1] + w[1:].lower() for w in name.split(" "))


def concentration_from_name(name: str) -> str | None:
    low = name.lower()
    if NOT_A_CONCENTRATION.search(low):
        return None
    for rx, conc in CONCENTRATION_RULES:
        if rx.search(low):
            return conc
    return None


def clean_year(y) -> int | None:
    try:
        y = int(y)
    except (TypeError, ValueError):
        return None
    return y if YEAR_MIN <= y <= YEAR_MAX else None


def note_family(name: str) -> str | None:
    low = name.lower()
    for fam, rx in FAMILY_RULES:
        if rx.search(low):
            return fam
    return None


def canonical_note(raw: str) -> str:
    n = nfc(raw) or ""
    n = n.lower()
    n = NOTE_ALIASES.get(n, n)
    return n


def parse_seed(path: Path) -> tuple[set[str], list[tuple[str, str]]]:
    """Return (house names, [(house, perfume)]) from supabase/seed.sql."""
    if not path.exists():
        return set(), []
    text = path.read_text(encoding="utf-8")
    houses = set(re.findall(r"^\s*\('([^']+(?:''[^']*)*)',\s*'[a-z0-9-]+'\),?\s*$", text, re.M))
    perfumes = re.findall(r"^\s*\('((?:[^']|'')+)',\s*'((?:[^']|'')+)',\s*\d{4},", text, re.M)
    fix = lambda s: s.replace("''", "'")
    return {fix(h) for h in houses}, [(fix(h), fix(p)) for h, p in perfumes]


def download(raw_dir: Path) -> None:
    raw_dir.mkdir(parents=True, exist_ok=True)
    for fn in RAW_FILES:
        gz = raw_dir / fn
        if not gz.exists():
            print(f"downloading {SOURCE_BASE}{fn} -> {gz}", file=sys.stderr)
            with urllib.request.urlopen(SOURCE_BASE + fn, timeout=120) as r, gz.open("wb") as f:
                shutil.copyfileobj(r, f)
        db = raw_dir / fn[:-3]
        if not db.exists():
            with gzip.open(gz, "rb") as r, db.open("wb") as f:
                shutil.copyfileobj(r, f)


def ro_connect(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{path}?mode=ro", uri=True)


def jsonl(path: Path, rows) -> int:
    n = 0
    with path.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
            n += 1
    return n


# --------------------------------------------------------------------------- main

def build(raw_dir: Path, out_dir: Path, include_prose_and_images: bool = False) -> dict:
    hot = ro_connect(raw_dir / "perfumes.db")
    cold = ro_connect(raw_dir / "perfumes_cold.db")
    stats: dict = {"source_rows": {}}

    # ---- houses -----------------------------------------------------------
    brand_rows = hot.execute("select id, name from brands").fetchall()
    stats["source_rows"]["brands"] = len(brand_rows)
    houses: dict[str, str] = {}           # slug -> display name
    brand_slug: dict[int, str] = {}       # brand_id -> slug
    merged_houses = []
    for bid, raw in brand_rows:
        name = smart_title_house(nfc(raw) or "")
        if not name:
            continue
        slug = slugify(name)
        if slug in houses and houses[slug] != name:
            merged_houses.append((name, houses[slug]))
        houses.setdefault(slug, name)
        brand_slug[bid] = slug
    stats["houses_merged_on_slug"] = merged_houses

    # ---- perfumes ---------------------------------------------------------
    perfume_rows = hot.execute(
        "select id, name, brand_id, year, gender, rating_avg, vote_count from perfumes"
    ).fetchall()
    stats["source_rows"]["perfumes"] = len(perfume_rows)

    descriptions = {
        pid: nfc(json.loads(doc).get("description"))
        for pid, doc in cold.execute("select id, doc from perfumes_cold")
    }

    accords_by_pid: dict[int, list[str]] = defaultdict(list)
    for pid, aname in hot.execute(
        "select pa.perfume_id, a.name from perfume_accords pa join accords a on a.id = pa.accord_id "
        "order by pa.perfume_id, pa.strength desc, a.name"
    ):
        lst = accords_by_pid[pid]
        a = (nfc(aname) or "").lower()
        if a and a not in lst and len(lst) < MAX_ACCORDS:
            lst.append(a)

    # group by (house_slug, lower(name)) so we can disambiguate collisions
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for pid, raw_name, bid, year, gender, rating, votes in perfume_rows:
        name = nfc(raw_name)
        slug = brand_slug.get(bid)
        if not name or not slug:
            continue
        groups[(slug, name.lower())].append({
            "id": pid, "name": name, "house_slug": slug, "year": clean_year(year),
            "gender": GENDER_MAP.get((gender or "").lower()),
            "rating": round(float(rating), 2) if rating is not None else None,
            "rating_count": int(votes) if votes else None,
        })

    kept: dict[int, dict] = {}
    taken: set[tuple[str, str]] = set()
    renamed, dropped = [], []
    gender_suffix = {"masculine": " for Men", "feminine": " for Women", "unisex": " (Unisex)"}
    for key, members in groups.items():
        members.sort(key=lambda m: (-(m["rating_count"] or 0), m["id"]))
        for i, m in enumerate(members):
            candidates = [m["name"]]
            if i > 0:
                genders = {x["gender"] for x in members}
                if len(genders) > 1 and m["gender"]:
                    candidates.append(m["name"] + gender_suffix[m["gender"]])
                if m["year"]:
                    candidates.append(f"{m['name']} ({m['year']})")
                    if len(genders) > 1 and m["gender"]:
                        candidates.append(f"{m['name']}{gender_suffix[m['gender']]} ({m['year']})")
            for cand in candidates:
                k = (m["house_slug"], cand.lower())
                if k not in taken:
                    taken.add(k)
                    if cand != m["name"]:
                        renamed.append((m["house_slug"], m["name"], cand))
                    m["name"] = cand
                    kept[m["id"]] = m
                    break
            else:
                dropped.append((m["house_slug"], m["name"], m["id"]))
    stats["perfumes_renamed_to_disambiguate"] = len(renamed)
    stats["perfumes_dropped_as_duplicates"] = len(dropped)
    stats["dropped_examples"] = dropped[:20]
    stats["renamed_examples"] = renamed[:20]

    # ---- notes ------------------------------------------------------------
    note_name: dict[int, str] = {}
    for nid, raw in hot.execute("select id, name from notes"):
        n = canonical_note(raw)
        if n:
            note_name[nid] = n
    stats["source_rows"]["notes"] = len(note_name)

    pn_rows = hot.execute("select perfume_id, note_id, tier from perfume_notes").fetchall()
    stats["source_rows"]["perfume_notes"] = len(pn_rows)
    perfume_notes: set[tuple[str, str, str, str]] = set()
    tiered_pids, flat_pids = set(), set()
    used_notes: set[str] = set()
    for pid, nid, tier in pn_rows:
        p = kept.get(pid)
        n = note_name.get(nid)
        if not p or not n or tier not in TIER_POSITION:
            continue
        (flat_pids if tier == 3 else tiered_pids).add(pid)
        perfume_notes.add((p["house_slug"], p["name"], n, TIER_POSITION[tier]))
        used_notes.add(n)

    # ---- write ------------------------------------------------------------
    out_dir.mkdir(parents=True, exist_ok=True)
    used_slugs = {p["house_slug"] for p in kept.values()}
    house_out = sorted(
        ({"name": n, "slug": s} for s, n in houses.items() if s in used_slugs),
        key=lambda h: h["slug"],
    )
    n_houses = jsonl(out_dir / "houses.jsonl", house_out)

    def perfume_record(p: dict) -> dict:
        house = houses[p["house_slug"]]
        return {
            "house_slug": p["house_slug"],
            "name": p["name"],
            "year": p["year"],
            "concentration": concentration_from_name(p["name"]),
            "gender": p["gender"],
            # Facts only by default: Fragrantica's prose and photos are their creative work and
            # are not redistributed; the app draws its own bottle illustrations instead.
            "image_url": f"https://fimgs.net/mdimg/perfume/375x500.{p['id']}.jpg" if include_prose_and_images else None,
            "description": descriptions.get(p["id"]) if include_prose_and_images else None,
            "accords": accords_by_pid.get(p["id"]) or None,
            "rating": p["rating"],
            "rating_count": p["rating_count"],
            "source": f"fragrantica:{p['id']}",
            "search_name": search_name(house, p["name"]),
        }

    perfume_out = [perfume_record(p) for p in sorted(kept.values(), key=lambda p: (p["house_slug"], p["name"].lower()))]
    n_perfumes = jsonl(out_dir / "perfumes.jsonl", perfume_out)

    notes_out = sorted(({"name": n, "family": note_family(n)} for n in used_notes), key=lambda r: r["name"])
    n_notes = jsonl(out_dir / "notes.jsonl", notes_out)

    pn_out = (
        {"house_slug": h, "perfume_name": pn, "note": n, "position": pos}
        for h, pn, n, pos in sorted(perfume_notes)
    )
    n_pn = jsonl(out_dir / "perfume_notes.jsonl", pn_out)

    # ---- stats ------------------------------------------------------------
    total = n_perfumes or 1
    pct = lambda k: round(100 * sum(1 for r in perfume_out if r[k] not in (None, [], "")) / total, 1)
    stats["counts"] = {"houses": n_houses, "perfumes": n_perfumes, "notes": n_notes, "perfume_notes": n_pn}
    stats["coverage_pct"] = {
        "year": pct("year"), "gender": pct("gender"), "concentration": pct("concentration"),
        "image_url": pct("image_url"), "description": pct("description"), "accords": pct("accords"),
        "rating": pct("rating"),
        "tiered_notes": round(100 * len(tiered_pids) / total, 1),
        "flat_notes_only": round(100 * len(flat_pids) / total, 1),
        "any_notes": round(100 * len(tiered_pids | flat_pids) / total, 1),
    }
    stats["vocab"] = {
        "gender": dict(Counter(r["gender"] for r in perfume_out)),
        "concentration": dict(Counter(r["concentration"] for r in perfume_out)),
        "note_family": dict(Counter(r["family"] for r in notes_out)),
    }

    # ---- seed compatibility -----------------------------------------------
    seed_houses, seed_perfumes = parse_seed(SEED_SQL)
    by_search = {r["search_name"]: r for r in perfume_out}
    missing_houses = sorted(h for h in seed_houses if slugify(h) not in houses)
    missing_perfumes = {}
    for h, p in seed_perfumes:
        want = search_name(h, p)
        if want in by_search:
            continue
        key = re.sub(r"[^a-z0-9 ]", "", want)
        near = sorted(
            (r for r in perfume_out if r["house_slug"] == slugify(h)
             and re.sub(r"[^a-z0-9 ]", "", r["search_name"]).startswith(key)),
            key=lambda r: -(r["rating_count"] or 0),
        )
        missing_perfumes[f"{h} / {p}"] = [f"{r['name']} ({r['year']})" for r in near[:4]]
    stats["seed"] = {
        "houses_checked": len(seed_houses), "perfumes_checked": len(seed_perfumes),
        "houses_missing": missing_houses, "perfumes_missing": missing_perfumes,
    }

    (out_dir / "stats.json").write_text(json.dumps(stats, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return stats


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raw-dir", required=True, type=Path, help="directory holding perfumes.db(.gz) and perfumes_cold.db(.gz)")
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parents[3] / "data" / "catalogue")
    ap.add_argument("--download", action="store_true", help="fetch the raw .db.gz files into --raw-dir if missing")
    ap.add_argument(
        "--include-prose-and-images",
        action="store_true",
        help="also emit Fragrantica descriptions and fimgs.net image URLs (NOT for public builds; default: facts only)",
    )
    args = ap.parse_args()

    if args.download:
        download(args.raw_dir)
    for fn in RAW_FILES:
        db = args.raw_dir / fn[:-3]
        if not db.exists():
            gz = args.raw_dir / fn
            if gz.exists():
                with gzip.open(gz, "rb") as r, db.open("wb") as f:
                    shutil.copyfileobj(r, f)
            else:
                sys.exit(f"missing {db} (use --download)")

    stats = build(args.raw_dir, args.out, args.include_prose_and_images)
    print(json.dumps({k: stats[k] for k in ("counts", "coverage_pct", "vocab", "seed")}, indent=2, ensure_ascii=False))
    print(f"renamed to disambiguate: {stats['perfumes_renamed_to_disambiguate']}, dropped duplicates: {stats['perfumes_dropped_as_duplicates']}")


if __name__ == "__main__":
    main()
