#!/usr/bin/env python3
r"""Build the verified cross-match data (src/data/crossmatch.json) and the per-question
index (src/data/questions-index.json) from COMMITTED data only — no network.

Inputs (all committed):
  - data/snapshot/response_entities.json   D0 raw per-response `entities[]` summary (full counts)
  - data/snapshot/national_questions.json  GenRank API v2 snapshot, edition 2026-12-27, method 7.3
                                           (entities_this_week = per-question list CAPPED at 20)
  - src/data/facilities.json               HIRA 「전국 병의원 및 약국 현황」 2026.9 — 진료과목 '재활의학과' 7,501곳
  - src/data/app-data.json                 compact app dataset (region/body entity records, rankings)

NORMALIZATION RULE (applied to every name before any comparison):
    norm(s) = re.sub(r"\s+", "", s)        # remove all whitespace only.
    No alias table, no parenthesis stripping, no partial/substring matching.

=== P0-4: 69 vs 63 root cause (investigated from the saved D0 raw) ===
  * facts.json 69곳 · 164회 → the D0 script counted the per-RESPONSE `entities[]` arrays of the
    30 surgery answers in the original raw results_orth_spine.json (164 entity entries, 69 distinct).
  * national_questions.json entities_this_week 63개 · 156회 → the stored per-question aggregated list
    is CAPPED AT 20 NAMES PER QUESTION. Four surgery questions had ≤20 names (identical); only
    `health-spine-best-general-6` had 28 names / 41 mentions in the raw and kept 20 / 33 in the
    stored list → 6 distinct names (8 mentions) are missing from the capped view:
      가톨릭대학교 은평성모병원, 건국대병원, 국민건강보험 일산병원, 국제바로병원,
      부평힘찬병원, 분당서울대학교병원, 인천사랑병원, 한림대동탄병원  (8 raw-only names; 2 of them
      also appear in other questions → 6 new unique names).
  * No hospital is invented or erased: 69/164 is the full count (adopted as official);
    63/156 is the top-20-capped view and is kept only in the reconciliation block.
  * Same for the 15-question wide figure: full 198/462 vs capped 172/422 (26 raw-only names).

=== P0-2: three independent metrics (never share a denominator) ===
  A. 재활 관련 표현 언급 여부 — 30 answers: 4-word integrated (재활·물리치료·도수치료·운동치료) 25/30,
     single word '재활' 24/30.
  B. 기관명에 '재활' 문자열 포함 여부 — 69 AI-named unique entities: 0 contain '재활'
     (also: answers naming a '재활'-named facility = 0/30; rule = API entity name string contains '재활').
  C. 해당 기관의 실제 '재활의학과' 신고 여부 — of the 69 AI-named entities, HIRA 재활의학과 list
     single-name match 21 · 동명 복수 후보 1 name(4 candidates) · 일치 없음 47.
     HIRA 7,501곳 is the NATIONAL population size and is NEVER used as a denominator for the 30 answers.

=== P0-3: strict 5-way classification (zero auto-confirmation of homonyms without region/address) ===
  기관명·지역 일치 / 단일 명칭 후보 / 동명 복수 후보 / 일치 없음 / 데이터 부족
  - Surgery 69 entities (national question has no region/address context):
      기관명·지역 일치 0 · 단일 명칭 후보 21 · 동명 복수 후보 1 (우리들병원, 4 HIRA rows) ·
      일치 없음 47 · 데이터 부족 0
  - AI record (regions/body/rankings) 94 name-match rows before resolution:
      8 homonym names = 27 rows; region cross-check resolves 7 names to 1 row each.
      Classified: 기관명·지역 일치 63 (7 homonym-resolved + 56 single-name with region-consistent context) ·
      단일 명칭 후보 10 (single name, no region context) · 동명 복수 후보 4 (서울본재활의학과의원 ×4) ·
      일치 없음 16 (homonym rows that fail the region cross-check → removed) ·
      데이터 부족 1 (온트재활의학과의원: GenRank region 강남구 vs HIRA 소재지 서초구 → 확인 불가)

Outputs:
  - src/data/crossmatch.json
  - src/data/questions-index.json   (31 national questions → /q/<slug>/)
  - patches src/data/facilities.json in place: ai (0/1/2/3), air ('identified'|'single'|'homonym'|'insufficient'), meta.ai*

Usage: python3 scripts/build-crossmatch.py
"""
import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NQ = ROOT / "data" / "snapshot" / "national_questions.json"
RENT = ROOT / "data" / "snapshot" / "response_entities.json"
FAC = ROOT / "src" / "data" / "facilities.json"
APP = ROOT / "src" / "data" / "app-data.json"
OUT_CM = ROOT / "src" / "data" / "crossmatch.json"
OUT_Q = ROOT / "src" / "data" / "questions-index.json"

CATEGORY_LABEL = {
    "services-health-orthopedics": "정형외과",
    "services-health-spine": "척추",
    "places-healthcare": "병원·클리닉",
    "services-fitness-pt": "PT 스튜디오",
}
SURGERY_SLUGS = [
    "health-orthopedics-best-fracture-rehabilitation",
    "health-orthopedics-best-hand",
    "proposal-ko-cbfac36f",
    "health-spine-best-general",
    "health-spine-best-general-6",
]
CAP = 20  # national_questions.json entities_this_week is capped at 20 per question


def norm(s: str) -> str:
    return re.sub(r"\s+", "", s or "")


def fac_brief(f):
    return {"name": f["n"], "s": f["s"], "g": f["g"], "l": f["l"], "a": f["a"], "t": f["t"]}


def main():
    nq = json.loads(NQ.read_text(encoding="utf-8"))
    rent = json.loads(RENT.read_text(encoding="utf-8"))
    fac_doc = json.loads(FAC.read_text(encoding="utf-8"))
    app = json.loads(APP.read_text(encoding="utf-8"))
    facilities = fac_doc["facilities"]
    app_region_by_slug = {r["slug"]: r for r in fac_doc["appRegions"]}
    snapshot_q = json.loads((ROOT / "data" / "snapshot" / "questions.json").read_text(encoding="utf-8"))

    q_cat = {}
    for cat_key, rows in snapshot_q.items():
        for r in rows:
            q_cat[r["slug"]] = cat_key

    nat_questions = []
    for key, group in (("orthopedics_spine", nq["orthopedics_spine"]), ("healthcare_pt", nq["healthcare_pt"])):
        for q in group:
            cat = q_cat.get(q["slug"])
            if not cat:
                if q["slug"].startswith("health-spine") or q["slug"].startswith("spinal-"):
                    cat = "services-health-spine"
                elif q["slug"].startswith("fitness-pt") or q["slug"].startswith("personal-training"):
                    cat = "services-fitness-pt"
                elif q["slug"].startswith(("healthcare", "liver-", "thyroid-", "hospitals-", "clinics-", "medical-")):
                    cat = "places-healthcare"
                else:
                    cat = "services-health-orthopedics"
            nat_questions.append((key, cat, q))
    by_slug = {q["slug"]: q for _, _, q in nat_questions}

    # HIRA name index (norm name → facility indices)
    by_name = collections.defaultdict(list)
    for i, f in enumerate(facilities):
        by_name[norm(f["n"])].append(i)

    # full per-response entity counts (all 31 national questions)
    rent_q = rent["questions"]

    # =====================================================================
    # 1. SURGERY BREAKTHROUGH (full per-response entities: 69 / 164)
    # =====================================================================
    surgery_qs = [by_slug[s] for s in SURGERY_SLUGS]
    auto = [q["slug"] for q in nq["orthopedics_spine"] if "수술" in q["text"] and "비수술" not in q["text"]]
    assert sorted(auto) == sorted(SURGERY_SLUGS), f"surgery selection mismatch: {auto}"

    name_mentions = collections.Counter()
    per_q_raw = []
    for s in SURGERY_SLUGS:
        rq = rent_q[s]
        for e in rq["entities"]:
            name_mentions[e["name"]] += e["count"]
        per_q_raw.append({"slug": s, "text": rq["text"], "entities": rq["entities"], "mentions": rq["entityMentions"], "names": rq["distinctEntities"]})
    unique_names = list(name_mentions.keys())
    assert len({norm(n) for n in unique_names}) == len(unique_names), "names collide after whitespace normalization"
    named_total = len(unique_names)
    mentions_total = sum(name_mentions.values())
    assert named_total == 69 and mentions_total == 164, (named_total, mentions_total)

    names_with_rehab = [n for n in unique_names if "재활" in n]
    confirmed, ambiguous, no_match = [], [], []
    for n in unique_names:
        hits = by_name.get(norm(n), [])
        if len(hits) == 1:
            f = facilities[hits[0]]
            confirmed.append({**fac_brief(f), "aiName": n, "mentions": name_mentions[n], "classification": "단일 명칭 후보"})
        elif len(hits) > 1:
            ambiguous.append({
                "aiName": n, "mentions": name_mentions[n], "classification": "동명 복수 후보",
                "candidates": [fac_brief(facilities[i]) for i in hits],
            })
        else:
            no_match.append({"aiName": n, "mentions": name_mentions[n], "classification": "일치 없음"})
    confirmed.sort(key=lambda x: (-x["mentions"], x["aiName"]))
    no_match.sort(key=lambda x: (-x["mentions"], x["aiName"]))
    level_counts = collections.Counter(c["l"] for c in confirmed)
    sido_counts = collections.Counter(c["s"] for c in confirmed)
    non_medical = [n for n in unique_names if n == "119"]

    per_q_out = []
    for pq in per_q_raw:
        qc, qa, qn = [], [], 0
        explorer = []
        for e in pq["entities"]:
            n = e["name"]
            hits = by_name.get(norm(n), [])
            has_rehab = "재활" in n
            if len(hits) == 1:
                f = facilities[hits[0]]
                qc.append({"aiName": n, "name": f["n"], "s": f["s"], "g": f["g"], "l": f["l"], "mentions": e["count"]})
                explorer.append({
                    "name": n, "mentions": e["count"], "hasRehabWord": has_rehab,
                    "result": "단일 명칭 후보", "hira": fac_brief(f), "candidates": None,
                    "check": "전화로 이 병원에 ‘재활의학과’ 외래·수술 후 재활 프로그램이 있는지, 그리고 심평원 등재기관이 이 병원이 맞는지 확인하세요.",
                })
            elif len(hits) > 1:
                qa.append({"aiName": n, "candidates": len(hits), "mentions": e["count"]})
                explorer.append({
                    "name": n, "mentions": e["count"], "hasRehabWord": has_rehab,
                    "result": "동명 복수 후보", "hira": None, "candidates": [fac_brief(facilities[i]) for i in hits],
                    "check": f"같은 이름의 심평원 기관이 {len(hits)}곳입니다. 주소·전화로 어느 지점인지 먼저 확인하세요.",
                })
            else:
                qn += 1
                explorer.append({
                    "name": n, "mentions": e["count"], "hasRehabWord": has_rehab,
                    "result": "일치 없음", "hira": None, "candidates": None,
                    "check": "심평원 ‘재활의학과’ 목록에 같은 이름이 없습니다 — 재활의학과가 없다는 뜻은 아니므로, 병원 공식명과 재활의학과 유무를 전화로 확인하세요.",
                })
        explorer.sort(key=lambda x: (-x["mentions"], x["name"]))
        per_q_out.append({
            "slug": pq["slug"], "text": pq["text"], "names": pq["names"], "mentions": pq["mentions"],
            "confirmed": qc, "ambiguous": qa, "noMatch": qn, "explorer": explorer,
        })

    surgery_block = {
        "questions": SURGERY_SLUGS,
        "answers": sum(q["answers"] for q in surgery_qs),
        "rehabConceptAnswers": sum(q["any_term_answers"] for q in surgery_qs),
        "rehabWordAnswers": sum(q["terms"].get("재활", 0) for q in surgery_qs),
        "namedEntities": named_total,
        "namedEntityMentions": mentions_total,
        "nonMedicalEntityNames": non_medical,
        "namesWithRehabWord": len(names_with_rehab),
        "matchedSingle": len(confirmed),
        "matchedSingleLevels": dict(level_counts.most_common()),
        "matchedSingleSido": dict(sido_counts.most_common()),
        "ambiguousNameCount": len(ambiguous),
        "ambiguousNames": ambiguous,
        "ambiguousCandidateRows": sum(len(a["candidates"]) for a in ambiguous),
        "noNameMatch": len(no_match),
        "noMatchExamples": [x["aiName"] for x in no_match[:8]],
        "matchedFacilities": confirmed,
        "noMatchAll": no_match,
        "perQuestion": per_q_out,
        "classification": {
            "identified": 0, "singleCandidate": len(confirmed), "ambiguous": len(ambiguous),
            "noMatch": len(no_match), "insufficient": 0,
        },
        "classificationNote": "전국 질문에는 지역·주소 문맥이 없어 이름이 1곳만 일치해도 ‘단일 명칭 후보’로 둡니다(기관명·지역 일치 아님).",
    }

    # =====================================================================
    # 1b. 69 vs 63 reconciliation (per-response entities vs top-20-capped list)
    # =====================================================================
    snap_names = collections.Counter()
    for q in surgery_qs:
        for e in q["entities_this_week"]:
            snap_names[e["name"]] += e["answers"]
    missing = [n for n in name_mentions if n not in snap_names]
    missing_detail = sorted([{"name": n, "mentions": name_mentions[n]} for n in missing], key=lambda x: (-x["mentions"], x["name"]))
    affected = None
    for s in SURGERY_SLUGS:
        q = by_slug[s]
        if rent_q[s]["distinctEntities"] > len(q["entities_this_week"]):
            stored_names = {e["name"] for e in q["entities_this_week"]}
            raw_only = [{"name": e["name"], "count": e["count"]} for e in rent_q[s]["entities"] if e["name"] not in stored_names]
            affected = {
                "slug": s, "text": q["text"],
                "rawNames": rent_q[s]["distinctEntities"], "rawMentions": rent_q[s]["entityMentions"],
                "storedNames": len(q["entities_this_week"]), "storedMentions": sum(e["answers"] for e in q["entities_this_week"]),
                "snapshotCap": CAP, "rawOnlyNames": raw_only, "rawOnlyCount": len(raw_only),
            }
    assert len(snap_names) == 63 and sum(snap_names.values()) == 156, (len(snap_names), sum(snap_names.values()))
    assert len(missing) == 6 and (mentions_total - sum(snap_names.values())) == 8, (len(missing), mentions_total - sum(snap_names.values()))
    snapcap_block = {
        "capPerQuestion": CAP,
        "surgery": {
            "snapshotNames": len(snap_names), "snapshotMentions": sum(snap_names.values()),
            "fullNames": named_total, "fullMentions": mentions_total,
            "missingNames": missing_detail, "missingNameCount": len(missing),
            "missingMentions": mentions_total - sum(snap_names.values()),
            "affectedQuestion": affected,
            "note": "national_questions.json 의 entities_this_week 는 질문당 상위 20개까지만 저장되어 있어, 다섯 중 한 질문(무릎 인공관절 수술)의 raw 28개 중 21~28위 8개 이름(8회)이 빠집니다. 그중 2개(국제바로병원·분당서울대학교병원)는 다른 수술 질문 목록에도 있어, 고유 기준으로는 6개 이름이 빠집니다. 빠진 이름은 삭제·왜곡이 아니라 상한 때문이며, 전체 raw 응답 엔티티 기준 69개·164회가 공식 수치입니다.",
        },
    }

    # =====================================================================
    # 2. AI RECORD (94 rows before) —— 5-way classification
    # =====================================================================
    src = collections.defaultdict(list)

    def add_src(n, item):
        if n and item not in src[norm(n)]:
            src[norm(n)].append(item)

    for r in app["regions"]:
        for n in r.get("namedRehab") or []:
            add_src(n, ("region", r["slug"], r["name"], r["sido"]))
    for b in app["bodyParts"]:
        for q in b["questions"]:
            for n in q.get("namedRehab") or []:
                add_src(n, ("body", q["slug"], None, None))
            for e in q.get("topEntities") or []:
                if "재활" in e.get("name", ""):
                    add_src(e["name"], ("bodyTop", q["slug"], None, None))
    for k, rk in app["rankings"].items():
        for e in rk.get("rehab") or []:
            add_src(e.get("name", ""), ("rank", k, None, None))
    ai_sources = {n: [[s[0], s[1]] for s in v] for n, v in src.items()}

    matched_names = [n for n in ai_sources if by_name.get(n)]
    rows_before = sum(len(by_name[n]) for n in matched_names)
    homonym_names = [n for n in matched_names if len(by_name[n]) > 1]
    homonym_rows_before = sum(len(by_name[n]) for n in homonym_names)

    def region_contains(ar, f):
        return f["s"] == ar["hiraSido"] and (ar["prefix"] == "" or f["g"].startswith(ar["prefix"]))

    flags = {}  # facility index -> (ai, air, classification, reason)
    resolved = []
    ambiguous_ai = []
    insufficient = []
    homonym_table = []
    removed_rows = 0
    for n in matched_names:
        idxs = by_name[n]
        reg_src = [s for s in src[n] if s[0] == "region"]
        reg_ctx = [{"slug": s[1], "name": s[2], "sido": s[3]} for s in reg_src]
        if len(idxs) == 1:
            f = facilities[idxs[0]]
            cons = [s for s in reg_src if region_contains(app_region_by_slug[s[1]], f)]
            conflict = [s for s in reg_src if not region_contains(app_region_by_slug[s[1]], f)]
            if cons:
                flags[idxs[0]] = (1, "identified", "기관명·지역 일치", f"이름 1곳 일치 + GenRank 지역({cons[0][2]}) 소재 일치")
            elif conflict:
                flags[idxs[0]] = (3, "insufficient", "데이터 부족", f"이름은 1곳 일치하나 GenRank 지역({conflict[0][2]})과 HIRA 소재지({f['s']} {f['g']})가 달라 동일 기관 여부 확인 불가")
                insufficient.append({"name": f["n"], "aiName": n, "hira": fac_brief(f), "regionContext": reg_ctx, "reason": "지역 불일치 (HIRA 소재지와 GenRank 지역이 다름)"})
            else:
                flags[idxs[0]] = (1, "single", "단일 명칭 후보", "이름이 1곳만 일치 · 지역 문맥 없음")
            continue

        # homonym group → inspect every row (27-row table)
        hits = set()
        for s in reg_src:
            ar = app_region_by_slug.get(s[1])
            if not ar:
                continue
            for i in idxs:
                if region_contains(ar, facilities[i]):
                    hits.add(i)
        if len(hits) == 1:
            chosen = next(iter(hits))
            flags[chosen] = (1, "identified", "기관명·지역 일치", f"동명 {len(idxs)}곳 중 GenRank 지역({reg_src[0][2]}) 소재와 일치하는 1곳")
            resolved.append({
                "name": facilities[chosen]["n"], "regionSlug": reg_src[0][1], "regionName": reg_src[0][2],
                "chosen": fac_brief(facilities[chosen]), "candidateCount": len(idxs),
                "candidates": [fac_brief(facilities[i]) for i in idxs],
            })
            removed_rows += len(idxs) - 1
            for i in idxs:
                homonym_table.append({
                    "name": facilities[i]["n"], **fac_brief(facilities[i]), "aiName": n,
                    "regionContext": reg_ctx,
                    "result": "기관명·지역 일치" if i == chosen else "일치 없음(지역 불일치 제외)",
                    "ai": 1 if i == chosen else 0,
                })
        else:
            for i in idxs:
                flags[i] = (2, "homonym", "동명 복수 후보", "같은 이름이 여러 곳 · 지역 문맥으로 1곳을 고를 수 없음")
                homonym_table.append({
                    "name": facilities[i]["n"], **fac_brief(facilities[i]), "aiName": n,
                    "regionContext": reg_ctx, "result": "동명 복수 후보", "ai": 2,
                })
            ambiguous_ai.append({
                "name": facilities[idxs[0]]["n"], "classification": "동명 복수 후보",
                "candidates": [fac_brief(facilities[i]) for i in idxs], "regionContext": [s[1] for s in reg_src],
            })

    cls_count = collections.Counter(v[2] for v in flags.values())
    cls_count["일치 없음"] += removed_rows
    # excluded rows (region mismatch) count toward '일치 없음' in the 94-row classification
    ai_records = {
        "aiNamesAll": len(ai_sources),
        "matchedNames": len(matched_names),
        "rowsBefore": rows_before,
        "homonymNamesBefore": len(homonym_names),
        "homonymRowsBefore": homonym_rows_before,
        "resolvedByRegion": resolved,
        "resolvedRows": len(resolved),
        "ambiguousNames": ambiguous_ai,
        "ambiguousRows": sum(1 for v in flags.values() if v[0] == 2),
        "insufficient": insufficient,
        "insufficientRows": sum(1 for v in flags.values() if v[0] == 3),
        "removedFalseRows": removed_rows,
        "confirmedRows": sum(1 for v in flags.values() if v[1] == "identified"),
        "singleCandidateRows": sum(1 for v in flags.values() if v[1] == "single"),
        "flaggedRows": sum(1 for v in flags.values() if v[0] >= 1),
        "classification": {
            "identified": sum(1 for v in flags.values() if v[2] == "기관명·지역 일치"),
            "singleCandidate": sum(1 for v in flags.values() if v[2] == "단일 명칭 후보"),
            "ambiguous": sum(1 for v in flags.values() if v[2] == "동명 복수 후보"),
            "noMatch": removed_rows,
            "insufficient": sum(1 for v in flags.values() if v[2] == "데이터 부족"),
        },
        "homonymTable": sorted(homonym_table, key=lambda x: (x["aiName"], 0 if x["result"] == "기관명·지역 일치" else 1, x["s"], x["g"])),
    }
    c = ai_records["classification"]
    assert c["identified"] + c["singleCandidate"] + c["ambiguous"] + c["noMatch"] + c["insufficient"] == 94, c
    assert len(ai_records["homonymTable"]) == 27, len(ai_records["homonymTable"])
    assert 94 == rows_before and 27 == homonym_rows_before, (rows_before, homonym_rows_before)

    # patch facilities.json
    for i, f in enumerate(facilities):
        v = flags.get(i)
        if v:
            f["ai"] = v[0]
            f["air"] = v[1]
            f["acl"] = v[2]
        else:
            f["ai"] = 0
            f.pop("air", None)
            f.pop("acl", None)
    meta = fac_doc["meta"]
    meta["aiMatched"] = ai_records["confirmedRows"] + ai_records["singleCandidateRows"]
    meta["aiIdentified"] = ai_records["classification"]["identified"]
    meta["aiSingleCandidate"] = ai_records["classification"]["singleCandidate"]
    meta["aiAmbiguousRows"] = ai_records["classification"]["ambiguous"]
    meta["aiInsufficientRows"] = ai_records["classification"]["insufficient"]
    meta["aiAmbiguousNames"] = len(ambiguous_ai)
    meta["aiMatchedNames"] = len(matched_names)
    meta["aiBeforeRows"] = rows_before
    meta["aiHomonymRowsBefore"] = homonym_rows_before
    meta["aiRule"] = (
        "GenRank.com 저장 데이터의 재활 시설 이름과 심평원 기관명을 공백 제거 후 완전 일치로 비교합니다. "
        "이름이 1곳만 일치해도 지역 문맥이 없으면 '단일 명칭 후보', GenRank 지역(시·도/시·군·구)과 소재가 일치하면 '기관명·지역 일치', "
        "같은 이름이 여러 곳이면 지역으로 1곳만 남을 때만 '기관명·지역 일치'하고 아니면 '동명 복수 후보(주소 확인 필요)', "
        "지역 문맥과 HIRA 소재지가 어긋나면 '데이터 부족'으로 둡니다. 동명 기관을 지역·주소 없이 자동 확정하지 않습니다."
    )
    meta["aiMatchNote"] = (
        "기관명·지역 일치 %d · 단일 명칭 후보 %d · 동명 복수 후보 %d행(이름 %d개) · 데이터 부족 %d행 · 지역 불일치 제외 %d행 (대조 전 %d행)"
        % (c["identified"], c["singleCandidate"], c["ambiguous"], len(ambiguous_ai), c["insufficient"], removed_rows, rows_before)
    )
    new_lim = (
        "AI(GenRank.com) 기록 대조 표시는 기관 이름 문자열을 공백 제거 후 완전 일치로 비교합니다. 이름이 1곳만 일치해도 지역 문맥이 없으면 "
        "‘단일 명칭 후보’, GenRank 지역과 소재가 맞으면 ‘기관명·지역 일치’, 같은 이름이 여러 곳이면 지역으로 1곳만 남을 때만 확인하고 아니면 "
        "‘동명 복수 후보(주소 확인 필요)’, 지역과 HIRA 소재지가 어긋나면 ‘데이터 부족’으로 표시합니다. 동명 기관을 지역·주소 없이 자동 확정하지 않습니다."
    )
    lims = meta.get("limitations") or []
    meta["limitations"] = [new_lim if (isinstance(x, str) and x.startswith("AI(GenRank.com) 기록 대조 표시")) else x for x in lims]
    if not any(isinstance(x, str) and x.startswith("AI(GenRank.com) 기록 대조 표시") for x in lims):
        meta["limitations"] = lims + [new_lim]
    fac_doc["meta"] = meta
    FAC.write_text(json.dumps(fac_doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # =====================================================================
    # 3. WIDE (15-question) full per-response entities: 198 / 462
    # =====================================================================
    wide_set = set()
    wide_mentions = 0
    for q in nq["orthopedics_spine"]:
        rq = rent_q[q["slug"]]
        for e in rq["entities"]:
            wide_set.add(norm(e["name"]))
            wide_mentions += e["count"]
    assert len(wide_set) == 198 and wide_mentions == 462, (len(wide_set), wide_mentions)
    cap_names = set()
    cap_mentions = 0
    for q in nq["orthopedics_spine"]:
        seen = set()
        for e in q["entities_this_week"]:
            k = norm(e["name"])
            if k in seen:
                continue
            seen.add(k)
            cap_names.add(k)
            cap_mentions += e["answers"]
    assert len(cap_names) == 172 and cap_mentions == 422, (len(cap_names), cap_mentions)
    wide_block = {
        "questions": len(nq["orthopedics_spine"]),
        "namedEntities": len(wide_set),
        "namedEntityMentions": wide_mentions,
        "snapshotCapNames": len(cap_names),
        "snapshotCapMentions": cap_mentions,
    }
    snapcap_block["wide"] = {
        "snapshotNames": len(cap_names), "snapshotMentions": cap_mentions,
        "fullNames": len(wide_set), "fullMentions": wide_mentions,
        "missingNameCount": len(wide_set - cap_names),
        "missingMentions": wide_mentions - cap_mentions,
    }

    out = {
        "meta": {
            "generatedBy": "scripts/build-crossmatch.py",
            "normalization": "norm(s) = re.sub(r'\\s+', '', s) — 공백만 제거. 별칭·괄호 제거·부분 일치 없음.",
            "entitySource": "data/snapshot/response_entities.json — D0 raw 응답별 entities[] 집계(전체)",
            "snapshotListSource": "data/snapshot/national_questions.json entities_this_week — 질문당 상위 20개 상한",
            "genrankSource": "GenRank.com API v2 (2026-12-27 · 방법론 7.3)",
            "hiraSource": "src/data/facilities.json — 심평원 「전국 병의원 및 약국 현황」 2026.9, 진료과목 ‘재활의학과’ 7,501곳",
            "reconciliation": "69/164(전체 응답별 엔티티) vs 63/156(질문당 상위 20개 상한 목록). 차이 6개 이름·8회 = 무릎 인공관절 질문의 21~28위 엔티티가 상한에 잘림. 상세: snapshotCap",
            "legacy": {
                "factsSurgery5": {"distinctEntities": 69, "entityMentions": 164, "verdict": "재현 확인 — 원본 raw 응답별 entities[] 기준 전체 집계 (공식)"},
                "snapshotTop20Surgery5": {"distinctEntities": 63, "entityMentions": 156, "verdict": "질문당 20개 상한 목록 기준 (참고)"},
                "factsWide": {"distinctEntities": 198, "entityMentions": 462, "verdict": "재현 확인 — 전체 집계 (공식)"},
                "snapshotTop20Wide": {"distinctEntities": 172, "entityMentions": 422, "verdict": "질문당 20개 상한 목록 기준 (참고)"},
            },
        },
        "surgery": surgery_block,
        "snapshotCap": snapcap_block,
        "aiRecords": ai_records,
        "wide": wide_block,
    }
    OUT_CM.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # =====================================================================
    # 4. QUESTION INDEX (31 national questions → /q/<slug>/)
    # =====================================================================
    snip = {}
    body_of = {}
    for b in app["bodyParts"]:
        for q in b["questions"]:
            snip[q["slug"]] = q.get("snippets") or []
            body_of[q["slug"]] = b["id"]

    surgery_set = set(SURGERY_SLUGS)
    per_q_cm = {x["slug"]: x for x in per_q_out}
    questions_out = []
    for key, cat, q in nat_questions:
        slug = q["slug"]
        rq = rent_q.get(slug)
        is_surg = slug in surgery_set
        cm = None
        if is_surg:
            pq = per_q_cm[slug]
            cm = {"names": pq["names"], "mentions": pq["mentions"], "confirmed": pq["confirmed"],
                  "ambiguous": pq["ambiguous"], "noMatch": pq["noMatch"], "explorer": pq["explorer"]}
        # entities: full per-response counts (all 31 have raw summary) merged with snapshot best rank
        rank_by_name = {e["name"]: e["best_rank_in_answer"] for e in q["entities_this_week"]}
        if rq:
            ents = [{"name": e["name"], "mentions": e["count"], "bestRank": rank_by_name.get(e["name"])} for e in rq["entities"]]
            ent_src = "response_entities"
            ent_total = rq["entityMentions"]
            ent_distinct = rq["distinctEntities"]
        else:
            ents = [{"name": e["name"], "mentions": e["answers"], "bestRank": e["best_rank_in_answer"]} for e in q["entities_this_week"]]
            ent_src = "snapshot_top20"
            ent_total = sum(e["answers"] for e in q["entities_this_week"])
            ent_distinct = len(ents)
        questions_out.append({
            "slug": slug,
            "text": q["text"],
            "cat": cat,
            "catLabel": CATEGORY_LABEL.get(cat, cat),
            "group": key,
            "weekStart": q.get("week_start", nq["week_start"]),
            "methodology": q.get("methodology_version", nq["methodology_version"]),
            "answers": q["answers"],
            "ok": q["ok"],
            "any": q["any_term_answers"],
            "named": q["answers_naming_rehab_entity"],
            "terms": q["terms"],
            "namedRehab": q["rehab_named_entities_this_week"],
            "entities": ents,
            "entitySource": ent_src,
            "entityMentions": ent_total,
            "entityDistinct": ent_distinct,
            "entities4w": [{"name": e["name"], "mentions": e["mentions_4w"], "meanRank": e["mean_rank_4w"]} for e in (q.get("top_entities_4w") or [])[:10]],
            "citationsTop": q.get("citations_top", [])[:10],
            "citationsTotal": q.get("citations_total", 0),
            "isSurgery": is_surg,
            "bodyId": body_of.get(slug),
            "snippets": (snip.get(slug) or [])[:2],
            "crossmatch": cm,
        })
    q_index = {
        "meta": {
            "generatedBy": "scripts/build-crossmatch.py",
            "weekStart": nq["week_start"],
            "methodology": nq["methodology_version"],
            "count": len(questions_out),
            "surgeryCount": len(SURGERY_SLUGS),
            "routePattern": "/q/<slug>/",
        },
        "questions": questions_out,
    }
    OUT_Q.write_text(json.dumps(q_index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"wrote {OUT_CM.relative_to(ROOT)} ({OUT_CM.stat().st_size/1024:.1f} KB)")
    print(f"wrote {OUT_Q.relative_to(ROOT)} ({OUT_Q.stat().st_size/1024:.1f} KB) · questions={len(questions_out)}")
    print(f"patched {FAC.relative_to(ROOT)} · flagged ai>=1 {ai_records['flaggedRows']} · classification {ai_records['classification']}")
    print("SURGERY:", named_total, "names /", mentions_total, "mentions ->",
          "rehab-name", len(names_with_rehab), "| single", len(confirmed), "| ambiguous", len(ambiguous),
          "| no-match", len(no_match))
    print("  levels:", dict(level_counts))
    print("SNAPSHOT CAP: surgery", len(snap_names), sum(snap_names.values()), "missing", missing_detail)
    print("AI RECORDS: classified", ai_records["classification"], "| homonym table rows", len(ai_records["homonymTable"]))
    print("WIDE:", len(wide_set), "names /", wide_mentions, "mentions (snapshot cap", len(cap_names), cap_mentions, ")")


if __name__ == "__main__":
    main()
