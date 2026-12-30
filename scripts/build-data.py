#!/usr/bin/env python3
"""Build the compact app dataset (src/data/app-data.json) from the D0 GenRank snapshot.

Source: downloads/surgery-next/data/ (GenRank.com API v2, edition 2026-12-27, methodology 7.3)
Only aggregated/stored API responses are used. No API key, no network calls.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data" / "snapshot"
OUT = ROOT / "src" / "data" / "app-data.json"

WEEK = "2026-12-27"
METHOD = "7.3"

# 부위 → URL id, 표시 순서는 해부학적 상단(목)→하단(발목) 흐름
PART_IDS = {"목": "neck", "어깨": "shoulder", "허리": "back", "무릎": "knee", "발목": "ankle", "손목": "wrist", "고관절": "hip"}
PART_ORDER = ["목", "어깨", "허리", "무릎", "발목", "손목", "고관절"]

# 질문 slug → 부위 id
Q_TO_PART = {}

# 시·도 접두사 → 한글 지역 묶음 (지역 인덱스용)
SIDO = [
    ("seoul", "서울"), ("busan", "부산"), ("daegu", "대구"), ("incheon", "인천"),
    ("gwangju", "광주"), ("daejeon", "대전"), ("ulsan", "울산"), ("sejong", "세종"),
    ("gg", "경기"), ("gangneung", "강원"), ("chuncheon", "강원"), ("wonju", "강원"),
    ("cheongju", "충북"), ("cheonan", "충남"), ("asan", "충남"), ("jeonju", "전북"),
    ("iksan", "전북"), ("mokpo", "전남"), ("suncheon", "전남"), ("yeosu", "전남"),
    ("pohang", "경북"), ("gumi", "경북"), ("changwon", "경남"), ("gimhae", "경남"),
    ("jinju", "경남"), ("yangsan", "경남"), ("jeju", "제주"),
]


def sido_of(slug: str) -> str:
    for pref, name in SIDO:
        if slug == pref or slug.startswith(pref + "-"):
            return name
    return "기타"


def load(name):
    with open(SRC / name, encoding="utf-8") as f:
        return json.load(f)


def rnd(x, n=4):
    return None if x is None else round(x, n)


def clean_md(s: str) -> str:
    s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"[#*`>_~|]+", " ", s)
    s = re.sub(r"\(https?://[^)]*\)", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([,.!?·:;])", r"\1", s)
    return s


def main():
    edition = load("edition.json")
    facts = load("facts.json")
    facts_reg = load("facts_regional.json")
    body_parts = load("body_parts.json")
    national = load("national_questions.json")
    reg_orth = load("regional_orthopedics.json")
    reg_pt = load("regional_fitness_pt.json")
    questions = load("questions.json")
    rankings = {
        "services-health-orthopedics": load("rankings_services-health-orthopedics.json"),
        "services-health-spine": load("rankings_services-health-spine.json"),
        "places-healthcare": load("rankings_places-healthcare.json"),
        "services-fitness-pt": load("rankings_services-fitness-pt.json"),
    }
    raw_orth = load("raw/results_orth_spine.json")["results"]
    raw_hc = load("raw/results_healthcare_pt.json")["results"]
    raw_reg_orth = load("raw/results_regional_services-health-orthopedics_part0.json")["results"] + \
        load("raw/results_regional_services-health-orthopedics_part1.json")["results"]
    raw_reg_pt = load("raw/results_regional_services-fitness-pt_part0.json")["results"] + \
        load("raw/results_regional_services-fitness-pt_part1.json")["results"]

    # ---------- entity slug maps ----------
    slug_global = {}
    for cat, rows in rankings.items():
        for r in rows:
            slug_global.setdefault(r["name"], r["slug"])
    for rr in raw_orth + raw_hc:
        for e in rr.get("entities", []):
            slug_global.setdefault(e["name"], e["slug"])
    reg_slugs = {"orth": {}, "pt": {}}
    for kind, rr_list in (("orth", raw_reg_orth), ("pt", raw_reg_pt)):
        for rr in rr_list:
            rslug = rr["question"]["slug"].split("--")[-1]
            for e in rr.get("entities", []):
                reg_slugs[kind].setdefault(rslug, {})[e["name"]] = e["slug"]

    def eslug(name, kind=None, rslug=None):
        if kind and rslug:
            s = reg_slugs.get(kind, {}).get(rslug, {}).get(name)
            if s:
                return s
        return slug_global.get(name, name)

    # ---------- national question lookup ----------
    nq_by_slug = {}
    for q in national["orthopedics_spine"] + national["healthcare_pt"]:
        nq_by_slug[q["slug"]] = q
    models = national["orthopedics_spine"][0]["models"]
    model_names = {m["model_id"]: m["name"] for m in models}

    # ---------- curated verbatim snippets (asserted against raw response_text) ----------
    # (slug, model_id substring, sentence as it appears after stripping markdown)
    CURATED_SNIPPETS = [
        ("health-orthopedics-best-shoulder", "gemini-3.5-flash-lite",
         "통증이 아주 오래되었거나 타원에서 파열 진단을 받아 수술적 치료나 대학병원 급의 체계적인 재활 시스템이 필요할 때 적합합니다."),
        ("health-orthopedics-best-shoulder", "naver-ai-mode",
         "검사 결과에 따라 약물·주사·물리치료 같은 보존치료를 먼저 고려하는지, 수술을 검토하는 기준은 무엇인지 확인하면 치료 방향을 이해하는 데 도움이 됩니다."),
        ("health-orthopedics-best-foot-ankle", "gemini-3.5-flash-lite",
         "두발로병원 (강남구 압구정): 족부 질환(발목, 족저근막염 등)을 집중적으로 다루며 서울대 출신 의료진과 족부 전용 세부 클리닉, 체계적인 체외충격파 및 재활 센터를 갖추고 있는 대표적인 족부 특화 병원입니다."),
        ("health-orthopedics-best-foot-ankle", "naver-ai-mode",
         "연세밸런스재활의학과의원 - 연세밸런스재활의학과의원 부천시 원미구에서 진료받을 곳을 찾는다면 살펴볼 만해요."),
        ("health-orthopedics-best-joint-treatment", "claude-haiku-5.5",
         "인천 부평·검단 일대: 한 리뷰 분석 글은 네이버·카카오 리뷰와 심평원 등록 정보를 함께 비교해 부평드림재활의학과의원과 본튼튼마취통증의학과의원을 리뷰 수와 평점이 함께 두드러진 곳으로 소개했습니다."),
        ("health-orthopedics-best-joint-treatment", "google-ai-overview",
         "수술 경험이 풍부하고 관절센터와 재활 시스템을 동시에 갖춘 2차 병원급 의료기관입니다."),
        ("orthopedic-clinics-sports-injuries-ko", "gemini-3.5-flash-lite",
         "스포츠 부상(스포츠 손상) 치료는 단순한 통증 완화를 넘어 원래의 운동 기능과 퍼포먼스를 완벽하게 회복하는 것이 핵심이기 때문에, 스포츠 의학 전문성과 체계적인 재활 시스템을 갖춘 곳을 찾는 것이 중요합니다."),
        ("health-orthopedics-best-fracture-rehabilitation", "gpt-6-luna",
         "고관절 골절은 병원 이름보다 수술을 지체하지 않고, 수술 후 재활까지 이어갈 수 있는지가 중요합니다."),
        ("health-orthopedics-best-fracture-rehabilitation", "gemini-3.5-flash-lite",
         "수술 후 재활 시스템: 수술 후 다시 걸으실 수 있도록 체계적인 재활 프로그램과 간호·간병 통합서비스가 잘 갖춰져 있는지 확인해야 합니다."),
        ("health-orthopedics-best-hand", "claude-haiku-5.5",
         "수술 건수, 수술 후 재활 프로그램, 해당 수술을 맡을 의사의 전문 분야를 함께 물어보시면 좋습니다."),
        ("health-orthopedics-best-hand", "google-ai-overview",
         "손목이나 손가락 수술은 수부외과 세부 전문의가 상주하고 미세수술·내시경 장비와 재활 연계가 갖춰진 병원이나 대학병원 정형외과 를 기준으로 고르는 것이 좋습니다."),
        ("proposal-ko-cbfac36f", "naver-ai-overview",
         "무지외반증 수술을 잘하는 병원을 선택할 때는 족부 전문의의 경험, 병원의 수술 방식, 그리고 체계적인 재활 시스템을 종합적으로 고려하는 것이 중요합니다."),
        ("proposal-ko-cbfac36f", "claude-haiku-5.5",
         "수술 후 관리: 입원 기간, 재활 계획, 회복 과정을 구체적으로 안내하는지 확인하세요."),
        ("pediatric-orthopedic-hospitals", "google-ai-overview",
         "연세대학교 세브란스 어린이병원: 국내 최대 규모의 척추이분증 클리닉을 비롯해 소아신경외과, 소아재활의학과 등과의 긴밀한 협진 시스템이 잘 구축되어 있습니다."),
        ("health-spine-best-general", "claude-haiku-5.5",
         "재활 체계: 수술 후 재활과 물리치료를 연계할 수 있는지도 중요한 기준입니다."),
        ("health-spine-best-general", "naver-ai-mode",
         "진료를 받을 때는 허리디스크나 협착증 등 현재 진단명을 기준으로, 해당 질환의 수술 경험과 수술 후 재활 관리를 확인해 보세요."),
        ("health-spine-best-general-5", "naver-ai-overview",
         "치료는 통증의 원인 레벨을 특정하는 것에서 시작하여, 신경근 차단술부터 신경성형술, 도수치료 및 코어 강화 운동까지 단계적으로 연결되는 협진 구조를 갖추는 것이 재발 방지에 도움이 됩니다."),
        ("health-spine-best-general-6", "gpt-6-luna",
         "무릎 인공관절 수술은 병원 이름만큼이나 실제로 수술할 의사의 슬관절·인공관절 수술 경험과 수술 후 재활 체계가 중요해요."),
        ("health-spine-best-general-6", "google-ai-overview",
         "재활 시스템: 인공관절 수술은 수술 후 초기 관절 각도 회복 재활이 매우 중요하므로 원내 전문 재활센터가 체계적으로 운영되는지 살펴보는 것이 좋습니다."),
        ("health-spine-best-general-2", "naver-ai-mode",
         "굿본정형외과 재활의학과의원 을지로 - 굿본정형외과 재활의학과의원 을지로 중구 을지로2가에 있으며"),
        ("health-spine-best-general-2", "naver-ai-overview",
         "비수술적 치료의 경우, 신경차단술, 물리치료, 약물치료, 도수치료 등이 있으며, 특히 고성능 진단 및 치료 장비를 갖추고 임상 경험이 풍부한 전문의가 있는 곳을 찾는 것이 좋습니다."),
        ("health-spine-best-general-4", "naver-ai-overview",
         "지역별 안내: 특정 지역(예: 경기 광주시)의 경우, 연세Y재활의학과의원, 하이탑정형외과의원 등이 추천되기도 합니다."),
        ("health-spine-best-general-3", "claude-haiku-5.5",
         "진료 방향: 측만각이 작으면 정기적인 경과 관찰과 운동치료, 중등도에서는 보조기(브레이스) 치료, 각도가 크거나 진행이 계속되면 수술을 검토합니다."),
        ("spinal-stenosis-treatment-hospitals", "gpt-6-luna",
         "서울아산병원 척추센터 — 여러 진료과가 협진하고, 비수술 치료·수술·재활을 연계합니다."),
    ]

    # clean every raw response once
    cleaned = {}  # (slug, model_id) -> cleaned text
    for res in raw_orth:
        slug = res["question"]["slug"]
        for r in res["responses"]:
            if r.get("response_text"):
                cleaned[(slug, r["model_id"])] = clean_md(r["response_text"])

    snippets_by_slug = {}
    missing_snips = []
    for slug, mid_part, sentence in CURATED_SNIPPETS:
        found = None
        for (s, mid), txt in cleaned.items():
            if s == slug and mid_part in mid and (sentence in txt or re.sub(r"\s+", "", sentence) in re.sub(r"\s+", "", txt)):
                found = {"model": model_names.get(mid, mid), "text": sentence}
                break
        if found:
            snippets_by_slug.setdefault(slug, []).append(found)
        else:
            missing_snips.append((slug, mid_part, sentence[:40]))
    if missing_snips:
        print("[warn] snippets not found verbatim:", missing_snips)

    # fallback: for any body-part question with no snippet, auto-pick one short rehab sentence
    term_re = re.compile(r"(재활|물리치료|물리 치료|도수치료|도수 치료|운동치료|운동 치료|재활치료|재활 치료)")
    for res in raw_orth:
        slug = res["question"]["slug"]
        if snippets_by_slug.get(slug):
            continue
        for r in res["responses"]:
            txt = cleaned.get((slug, r["model_id"]), "")
            if not txt:
                continue
            cands = [c.strip() for c in re.split(r"(?<=[.!?。])\s+", txt) if term_re.search(c) and 25 <= len(c.strip()) <= 120]
            if cands:
                snippets_by_slug.setdefault(slug, []).append({"model": model_names.get(r["model_id"], r["model_id"]), "text": cands[0]})
                break
    for k in snippets_by_slug:
        snippets_by_slug[k] = snippets_by_slug[k][:2]

    # ---------- meta ----------
    meta = {
        "weekStart": edition["week_start"],
        "previousWeek": edition["previous_week"],
        "methodology": edition["methodology_version"],
        "fetchedAt": edition["fetched_at_kst"],
        "categories": {},
        "models": [{"id": m["model_id"], "name": m["name"], "weight": m["weight"]} for m in models],
        "runCompleted": edition["runs_latest_completed_week"],
    }
    for key, c in edition["categories"].items():
        meta["categories"][key] = {
            "key": key, "name": c["name_ko"], "totalRanked": c["total_ranked"],
            "questionsActive": c["questions_active"], "questionsRetired": c["questions_retired"],
            "leaders": [{"rank": x["rank"], "name": x["name"], "slug": x["slug"], "score": rnd(x["score"], 1)} for x in c["leaders"]],
            "rehabCount": facts["F2"][key]["rehab_named_count"],
            "highestRehabRank": facts["F2"][key]["highest_rank"],
            "rehabInTop20": facts["F2"][key]["in_top20"],
        }

    # ---------- hook ----------
    s5 = facts["F1_surgery5"]
    f1 = facts["F1"]
    pq = f1["per_question"]
    qtext = {q["slug"]: q["text"] for q in national["orthopedics_spine"]}
    qok = {q["slug"]: q["ok"] for q in national["orthopedics_spine"]}
    s5_questions = []
    for slug in s5["questions"]:
        p = pq[slug]
        s5_questions.append({
            "slug": slug, "text": qtext[slug], "answers": p["answers"], "ok": p["statuses"].get("ok", p["answers"]),
            "any": p["any_term"], "재활": p["재활"], "물리치료": p["물리치료"], "도수치료": p["도수치료"],
            "운동치료": p["운동치료"], "재활치료": p["재활치료"], "named": p["named_rehab_entity_answers"],
        })
    wide_questions = []
    for q in national["orthopedics_spine"]:
        p = pq[q["slug"]]
        part = None
        for ko, bp in body_parts["parts"].items():
            if any(x["slug"] == q["slug"] for x in bp["questions"]):
                part = PART_IDS[ko]
        wide_questions.append({
            "slug": q["slug"], "text": q["text"], "answers": p["answers"], "ok": q["ok"], "any": p["any_term"],
            "재활": p["재활"], "물리치료": p["물리치료"], "도수치료": p["도수치료"], "운동치료": p["운동치료"],
            "재활치료": p["재활치료"], "named": p["named_rehab_entity_answers"], "part": part,
        })
    wide_models = []
    for mid, mv in f1["models"].items():
        wide_models.append({
            "id": mid, "name": model_names.get(mid, mid), "answers": mv["answers"], "any": mv["any_term"],
            "재활": mv["재활"], "named": mv["named_rehab_entity_answers"],
        })

    # regional aggregates + top5/top20 counts recomputed from stored regional rows
    reg_rows_orth = reg_orth["regions"]
    reg_rows_pt = reg_pt["regions"]
    top5_orth = sum(1 for r in reg_rows_orth if any("재활" in e["name"] for e in r["top_entities_4w"][:5]))
    top20_orth = sum(1 for r in reg_rows_orth if any("재활" in e["name"] for e in r["top_entities_4w"][:20]))
    top5_pt = sum(1 for r in reg_rows_pt if any("재활" in e["name"] for e in r["top_entities_4w"][:5]))
    top20_pt = sum(1 for r in reg_rows_pt if any("재활" in e["name"] for e in r["top_entities_4w"][:20]))

    fr_o = facts_reg["services-health-orthopedics"]
    fr_p = facts_reg["services-fitness-pt"]

    view_counts = {}
    for q in national["healthcare_pt"]:
        if q["slug"] in ("healthcare-best-rehab", "fitness-pt-best-rehabilitation-2"):
            view_counts[q["slug"]] = {
                "slug": q["slug"], "text": q["text"], "answers": q["answers"], "any": q["any_term_answers"],
                "named": q["answers_naming_rehab_entity"], "namedDistinct": len(q["rehab_named_entities_this_week"]),
                "top": [{"name": e["name"], "mentions": e["mentions_4w"], "slug": eslug(e["name"])} for e in q["top_entities_4w"][:8]],
            }

    hook = {
        "surgery5": {
            "Q": s5["Q"], "N": s5["N_answers"], "ok": s5["answers_ok"], "any": s5["any_term_answers"],
            "재활": s5["재활"], "물리치료": s5["물리치료"], "도수치료": s5["도수치료"],
            "namedAnswers": s5["answers_naming_rehab_entity"], "distinctEntities": s5["distinct_entities"],
            "entityMentions": s5["entity_mentions"], "rehabNamedDistinct": s5["rehab_named_distinct"],
            "questions": s5_questions,
        },
        "wide": {
            "Q": f1["Q"], "N": f1["N_answers_total"], "ok": f1["answers_ok"], "empty": f1["answers_empty_or_failed"],
            "terms": f1["term_answers"], "any": f1["any_term_answers"], "named": f1["answers_naming_rehab_entity"],
            "namedRehabEntities": f1["distinct_named_rehab_entities"], "distinctEntities": 198, "entityMentions": 462,
            "deptOnly": f1["answers_dept_only"], "wordOnlyNoName": f1["answers_mention_word_but_name_no_rehab_entity"],
            "noTerm": f1["answers_no_rehab_term"],
            "orthopedics": {"Q": f1["orthopedics_only"]["Q"], "answers": f1["orthopedics_only"]["answers_total"],
                            "ok": f1["orthopedics_only"]["answers_ok"], "any": f1["orthopedics_only"]["any_term_answers"],
                            "named": f1["orthopedics_only"]["answers_naming_rehab_entity"]},
            "spine": {"Q": f1["spine_only"]["Q"], "answers": f1["spine_only"]["answers_total"],
                      "ok": f1["spine_only"]["answers_ok"], "any": f1["spine_only"]["any_term_answers"],
                      "named": f1["spine_only"]["answers_naming_rehab_entity"]},
            "nonSurgery": {
                "Q": len([s for s in pq if s not in set(s5["questions"])]),
                "N": sum(pq[s]["answers"] for s in pq if s not in set(s5["questions"])),
                "any": sum(pq[s]["any_term"] for s in pq if s not in set(s5["questions"])),
                "named": sum(pq[s]["named_rehab_entity_answers"] for s in pq if s not in set(s5["questions"])),
            },
            "questions": wide_questions, "models": wide_models,
        },
        "regional": {
            "orth": {
                "regions": fr_o["regions"], "answers": fr_o["answers"], "any": fr_o["any_term_answers"],
                "anyShare": rnd(fr_o["any_term_share"]), "namedAnswers": fr_o["answers_naming_rehab_entity"],
                "namedMentions": fr_o["rehab_named_entity_mentions"], "citations": fr_o["citations_total"],
                "domains": fr_o["distinct_domains"], "naver": fr_o["naver_citations"], "naverShare": rnd(fr_o["naver_share"]),
                "platform": fr_o["platform_citations"], "platformShare": rnd(fr_o["platform_share"]),
                "topDomains": fr_o["top_domains"][:10], "top5RehabRegions": top5_orth, "top20RehabRegions": top20_orth,
            },
            "pt": {
                "regions": fr_p["regions"], "answers": fr_p["answers"], "any": fr_p["any_term_answers"],
                "anyShare": rnd(fr_p["any_term_share"]), "namedAnswers": fr_p["answers_naming_rehab_entity"],
                "namedMentions": fr_p["rehab_named_entity_mentions"], "citations": fr_p["citations_total"],
                "domains": fr_p["distinct_domains"], "naver": fr_p["naver_citations"], "naverShare": rnd(fr_p["naver_share"]),
                "platform": fr_p["platform_citations"], "platformShare": rnd(fr_p["platform_share"]),
                "topDomains": fr_p["top_domains"][:10], "top5RehabRegions": top5_pt, "top20RehabRegions": top20_pt,
            },
        },
        "contrast": view_counts,
    }

    # ---------- body parts ----------
    body_out = []
    for ko in PART_ORDER:
        bp = body_parts["parts"][ko]
        qlist = []
        for q in bp["questions"]:
            nq = nq_by_slug[q["slug"]]
            ents = [{"name": e["name"], "mentions": e["mentions_4w"], "meanRank": rnd(e["mean_rank_4w"], 2),
                     "slug": eslug(e["name"])} for e in nq["top_entities_4w"][:10]]
            qlist.append({
                "slug": q["slug"], "text": q["text"], "answers": q["answers"], "ok": nq["ok"],
                "any": q["any_term_answers"],
                "terms": {"재활": q["재활"], "물리치료": q["물리치료"], "도수치료": q["도수치료"]},
                "named": q["answers_naming_rehab_entity"],
                "namedRehab": nq["rehab_named_entities_this_week"],
                "topEntities": ents,
                "top4w": [{"name": e["name"], "mentions": e["mentions_4w"], "meanRank": rnd(e["mean_rank_4w"], 2),
                           "slug": eslug(e["name"])} for e in nq["top_entities_4w"][:5]],
                "citationsTotal": nq["citations_total"],
                "snippets": snippets_by_slug.get(q["slug"], []),
                "page": "body/" + PART_IDS[ko] + "/",
            })
        body_out.append({
            "id": PART_IDS[ko], "label": ko, "questionCount": len(qlist), "answers": bp["answers"],
            "any": bp["any_term_answers"], "named": bp["answers_naming_rehab_entity"],
            "questions": qlist,
        })

    # ---------- regions ----------
    pt_by_slug = {r["region_slug"]: r for r in reg_rows_pt}

    def pack_region(r, kind):
        rslug = r["region_slug"]
        ents = [{"name": e["name"], "mentions": e["mentions_4w"], "meanRank": rnd(e["mean_rank_4w"], 2),
                 "slug": eslug(e["name"], kind, rslug)} for e in r["top_entities_4w"][:10]]
        this_week = [{"name": e["name"], "answers": e["answers"], "bestRank": e["best_rank_in_answer"],
                      "slug": eslug(e["name"], kind, rslug)} for e in r["entities_this_week"][:6]]
        return {
            "slug": rslug, "name": r["region_name"], "level": r["region_level"], "sido": sido_of(rslug),
            "questionSlug": r["question_slug"], "questionText": r["text"], "answers": r["answers"], "ok": r["ok"],
            "any": r["any_term_answers"], "terms": r["terms"], "named": r["answers_naming_rehab_entity"],
            "namedRehab": r["rehab_named_entities_this_week"],
            "citationsTotal": r["citations_total"], "citationsTop": r["citations_top"][:6],
            "topEntities": ents, "thisWeek": this_week,
            "top5HasRehab": any("재활" in e["name"] for e in r["top_entities_4w"][:5]),
        }

    regions_out = []
    for r in reg_rows_orth:
        o = pack_region(r, "orth")
        pt = pt_by_slug.get(r["region_slug"])
        o["pt"] = pack_region(pt, "pt") if pt else None
        regions_out.append(o)
    # safety: PT-only regions (none in this edition, handled anyway)
    orth_slugs = {r["region_slug"] for r in reg_rows_orth}
    for r in reg_rows_pt:
        if r["region_slug"] not in orth_slugs:
            regions_out.append({
                "slug": r["region_slug"], "name": r["region_name"], "level": r["region_level"], "sido": sido_of(r["region_slug"]),
                "questionSlug": None, "questionText": None, "answers": 0, "ok": 0, "any": 0, "terms": None, "named": 0,
                "namedRehab": [], "citationsTotal": 0, "citationsTop": [], "topEntities": [], "thisWeek": [],
                "top5HasRehab": False, "pt": pack_region(r, "pt"), "orthoMissing": True,
            })

    # ---------- rankings (evidence + leaders) ----------
    def pack_ranking(key, top_n, rehab_n=15):
        rows = rankings[key]
        top = [{"rank": r["rank"], "name": r["name"], "slug": r["slug"], "score": rnd(r["score"], 2), "prev": r.get("previous_rank")} for r in rows[:top_n]]
        rehab = [{"rank": r["rank"], "name": r["name"], "slug": r["slug"], "score": rnd(r["score"], 2), "prev": r.get("previous_rank")} for r in rows if "재활" in r["name"]][:rehab_n]
        return {"total": len(rows), "top": top, "rehab": rehab}

    rank_out = {
        "services-health-orthopedics": pack_ranking("services-health-orthopedics", 12),
        "services-health-spine": pack_ranking("services-health-spine", 10),
        "places-healthcare": pack_ranking("places-healthcare", 10, 8),
        "services-fitness-pt": pack_ranking("services-fitness-pt", 10, 8),
    }

    # ---------- official policy (verified official sources, 2026-07-01) ----------
    policy = {
        "title": "도수치료 관리급여",
        "effective": "2026-07-01",
        "notices": ["보건복지부 고시 제2026-134호", "제2026-135호", "제2026-136호"],
        "fee": 43850,
        "patientShare": 0.95,
        "patientPay": 41658,
        "durationMin": 30,
        "perDay": 1,
        "perWeek": 2,
        "perYear": 15,
        "exceptionPerYear": 24,
        "prerequisite": "기본적으로 기본물리치료 및 단순재활치료를 최소 2주, 4회 이상 우선 시행합니다.",
        "earlyException": "다만 수술 후 관절운동범위 제한 등 조기 치료가 필요한 경우에는 의사의 의학적 판단에 따라 기본치료(2주·4회)를 먼저 시행하지 않고 도수치료를 시행할 수 있습니다.",
        "exceptionNote": "단순히 수술을 받았다는 이유만으로 자동 인정되지 않으며, 관절 구축·강직의 뚜렷한 소견이 있는 경우 기존 15회를 포함한 ‘연간 총 24회’까지 인정됩니다.",
        "costNote": "1회 수가 43,850원, 본인부담률 95%. 단순 계산상 환자 부담 약 41,658원(반올림). 실제 본인부담액은 의료기관에 확인하세요.",
        "overLimit": "관리급여 인정 횟수를 초과한 경우 해당 초과분은 건강보험 급여로 산정할 수 없습니다. 환자 부담으로 치료를 이용할 수 있는 경우에도 건강보험 및 실손보험 적용 여부는 별도로 확인해야 합니다.",
        "excerpt": "수술이나 골절 등으로 관절 구축 또는 강직이 뚜렷한 경우에는 의사의 의학적 판단에 따라 예외적으로 연간 최대 24회까지 인정된다.",
        "sources": [
            {"label": "보건복지부 보도자료 (2026-07-01, 대한민국 정책브리핑)", "url": "https://www.korea.kr/news/policyNewsView.do?newsId=148967461"},
            {"label": "건강보험심사평가원 공지 — 도수치료 관리급여 전환 관련 급여기준 안내 (2026-06-29)", "url": "https://www.hira.or.kr/bbsDummy.do?brdBltNo=12133&brdScnBltNo=4&pageIndex=1&pgmid=HIRAA020002000100"},
        ],
    }

    # ---------- citation buckets (national, from D0 DATA_FACTS §4; sums to 522) ----------
    citation_national = {
        "total": 522, "domains": 215, "answersWithCitations": 85, "answersTotal": 90,
        "rows": [
            {"key": "hospital", "label": "병원·의원 자체 홈페이지 등", "citations": 268, "share": 0.5134, "note": "seoulchuk.com 11 · wooridul.co.kr 8 · cheilos.com 7"},
            {"key": "naver", "label": "네이버 (블로그·지도·플레이스·카페)", "citations": 127, "share": 0.2433, "note": "blog.naver 45 · map.naver 38 · m.place.naver 25"},
            {"key": "youtube", "label": "유튜브", "citations": 28, "share": 0.0536, "note": "youtube.com"},
            {"key": "public", "label": "공공·공식 (go.kr·or.kr 등)", "citations": 20, "share": 0.0383, "note": "mohw.go.kr 4 · kpos.or.kr 3"},
            {"key": "review", "label": "리뷰·중개·예약 플랫폼", "citations": 19, "share": 0.0364, "note": "my-doctor.io 0 · cashdoc.me 0 · modoodoc.com 1"},
            {"key": "media", "label": "미디어", "citations": 18, "share": 0.0345, "note": "docdocdoc.co.kr 2 · koreadaily.com 2"},
            {"key": "academic", "label": "학술·백과", "citations": 18, "share": 0.0345, "note": "en.wikipedia.org 5 · jamanetwork.com 2"},
            {"key": "genrank", "label": "genrank.com 자체 인용", "citations": 13, "share": 0.0249, "note": "—"},
            {"key": "other", "label": "기타 플랫폼 (다음·네이트·dcinside·tistory 등)", "citations": 11, "share": 0.0211, "note": "a-ha.io 3"},
        ],
    }
    citation_regional = {
        "total": fr_o["citations_total"], "domains": fr_o["distinct_domains"], "regions": fr_o["regions"],
        "rows": [
            {"key": "naver", "label": "네이버", "citations": fr_o["naver_citations"], "share": rnd(fr_o["naver_share"], 4),
             "note": "map.naver 599 · m.place.naver 586 · blog.naver 79"},
            {"key": "review", "label": "리뷰·중개 (my-doctor.io·modoodoc·cashdoc 등)", "citations": sum(
                v for k, v in fr_o["platform_citations"].items()), "share": rnd(fr_o["platform_share"], 4),
             "note": "my-doctor.io 191 · modoodoc 124 · cashdoc 64 · goodoc 30"},
            {"key": "youtube", "label": "유튜브", "citations": 4, "share": 0.0014, "note": "youtube.com"},
        ],
    }
    # 'others' residual for regional
    used_reg = sum(r["citations"] for r in citation_regional["rows"])
    citation_regional["rows"].append({
        "key": "other", "label": "병원 홈페이지·공공·기타", "citations": citation_regional["total"] - used_reg,
        "share": rnd((citation_regional["total"] - used_reg) / citation_regional["total"], 4), "note": "hira.or.kr 40 · genrank.com 104 등",
    })

    evidence = {
        "policy": policy,
        "citationNational": citation_national,
        "citationRegional": citation_regional,
        "f2": {
            "ortho": {"total": 268, "rehab": 12, "highest": 63, "highestName": "부평드림재활의학과의원", "top20": 0, "top50": 0},
            "spine": {"total": 200, "rehab": 13, "highest": 86, "highestName": "시청역에이엠재활의학과의원", "top20": 0, "top50": 0},
            "combined": {"entries": 468, "distinct": 408, "rehabEntries": 25, "rehabDistinct": 22, "highest": 63, "top20": 0, "top50": 0},
            "healthcare": {"total": 214, "rehab": 27, "highest": 6, "highestName": "국립재활원", "top20": 3},
            "pt": {"total": 291, "rehab": 13, "highest": 15, "highestName": "시나브로 재활운동전문스튜디오 광주점", "top20": 1},
        },
        "limits": [
            "질문 편향: '수술 잘하는 병원'을 물으면 AI가 수술 병원을 먼저 부르는 것은 자연스럽고, 그것만으로는 실패가 아닙니다. 이 앱이 세는 것은 25/30편(83.3%, 4단어 통합 기준 · ‘재활’ 낱말만 24/30편 80.0%)이 스스로 '재활이 중요하다'고 말한 뒤에도 시설 이름은 0/30편이었다는 점이며, 수술 질문 5개(30답)·전체 15질문(90답)·places-healthcare 순위표의 3중 대조를 함께 봅니다.",
            "한 주(2026-12-27 에디션)의 스냅샷입니다. AI 답변은 매주 다시 측정되며 순위와 문장이 달라질 수 있습니다.",
            "질문 5개×AI 6곳=30편(수술 질문)과 15개×6=90편(정형외과·척추 활성 질문)은 작은 표본입니다. 'AI 답변에서 이름이 오르는가'를 본 것이며, 실제 임상 실력이나 치료 결과의 순위가 아닙니다.",
            "0/30은 'AI가 재활시설을 전혀 추천하지 않는다'는 뜻이 아니라, '해당 주간(2026-12-27)·해당 질문 5개·응답 표본 30편의 본문에 재활시설명이 직접 등장하지 않았다'는 뜻입니다. 표본 독립성 주의: 30편은 같은 AI 6곳에 유사 질문을 반복한 응답이라 서로 독립적인 관측치가 아니며, 이 비율을 전체 AI·전체 질문으로 확대하지 않습니다.",
            "낱말 검색은 response_text 안의 '재활·물리치료·물리 치료·도수치료·도수 치료·운동치료·운동 치료·재활치료·재활 치료' 문자열을 셌습니다(띄어쓰기 변형 포함).",
            "시설명 판정 기준: ‘재활 시설 이름이 나온 답’은 각 답변에 GenRank.com API가 붙인 엔티티 목록 중 이름에 ‘재활’이 들어간 엔티티가 1곳 이상인 답을 셉니다(수동 판정이 아닌 이름 문자열 자동 판정). 정식 의료기관명·약칭·원내 재활센터명 등 명칭에 ‘재활’이 있으면 포함하고, ‘재활 프로그램·재활 시스템·재활의학과’ 같은 일반 프로그램·진료과 명칭은 제외합니다. 같은 답변의 반복 언급은 1편으로, 여러 답변의 같은 시설은 이름 기준 고유 집합으로 중복 제거합니다. 이름에 ‘재활’이 없는 재활 시설은 잡히지 않을 수 있습니다.",
            "F3 분모 구분: 본 분석의 출처 비율은 인용 발생 건수 기준이며 동일 URL의 반복 인용을 독립적인 출처로 간주하지 않습니다. 별도로 고유 URL 및 고유 도메인 수를 공개하여 출처 다양성과 인용 빈도를 구분합니다. 지역별 인용량 차이도 존재하므로 전국 단위와 지역 단위의 비율을 동일한 모집단의 직접 비교로 해석하지 않습니다.",
            "F3 인용 출처: 답변 1편의 citations[] 항목 1건을 인용 1건으로 세며 URL 단위 중복 제거는 하지 않았습니다(답변 안 중복 URL 0건, 전국 522건 중 고유 URL 444개, 지역 2,889건 중 고유 URL 2,633개). 고유 도메인만 도메인 기준으로 중복 제거(전국 215·지역 582)했습니다. 분류는 도메인 단위 수동 규칙으로 전국 9버킷·지역 4버킷(네이버·리뷰/중개·유튜브·그 외)이라 입도가 다르며, 지역은 72곳 각 6답으로 같지만 지역당 인용 수가 26~60건(중앙값 40)으로 달라 가중치 보정을 하지 않았습니다.",
            "인용 출처 분류는 도메인 단위 수동 규칙이며, API의 type 분류(other 301/522)와 교차 확인했습니다.",
            "정형외과·척추 90편 중 status ok 88편, empty 2편(Google AI Overviews)이 포함되어 있습니다.",
            "공식 기준의 범위: Track B 도수치료 관리급여 숫자(43,850원·본인부담률 95%·연 15회·연간 총 24회 등)는 도수치료에만 적용되는 별도 제도 기준입니다. 단순 계산상 환자 부담 약 41,658원은 반올림 값이며 실제 본인부담액은 의료기관에 확인해야 합니다. 기본물리치료·단순재활치료 2주·4회 이상 우선 시행은 원칙이며, 수술 후 관절운동범위 제한 등 조기 치료가 필요하면 의사의 의학적 판단에 따라 기본치료 없이 도수치료를 시행할 수 있습니다. 관리급여 인정 횟수를 초과한 경우 해당 초과분은 건강보험 급여로 산정할 수 없습니다. 환자 부담으로 치료를 이용할 수 있는 경우에도 건강보험 및 실손보험 적용 여부는 별도로 확인해야 합니다. Track A 건강보험 급여 재활치료(단순재활치료·전문재활치료)의 본인부담률·횟수는 진단·기관 종별·산정 기준에 따라 다르므로 숫자로 대신하지 않고 담당 의사·원무과 확인으로 안내합니다.",
            "GenRank.com의 AI 추천 순위는 품질·판매 순위가 아니며, 특정 병원의 우열을 보증하지 않습니다.",
        ],
        "method": {
            "panel": [{"name": m["name"], "weight": m["weight"]} for m in models],
            "cadence": "매주 일요일 00:00 KST 시작 주가 completed가 되면 확정. 이번 주는 2026-12-27 에디션(방법론 7.3).",
            "api": "GenRank.com API v2 (GET 전용, language=ko). 응답을 저장해 정적 빌드에 사용하며 브라우저에서 API를 호출하지 않습니다.",
        },
    }

    data = {
        "meta": meta, "hook": hook, "bodyParts": body_out, "regions": regions_out,
        "rankings": rank_out, "evidence": evidence,
    }

    # v2.1: adopt the full per-response entity counts verified by build-crossmatch.py
    # (69/164 surgery 5, 198/462 wide). national_questions.json entities_this_week is capped at
    # 20 per question (63/156, 172/422) — see crossmatch.json meta.reconciliation & snapshotCap.
    cm_path = ROOT / "src" / "data" / "crossmatch.json"
    if cm_path.exists():
        cm = json.loads(cm_path.read_text(encoding="utf-8"))
        hook["surgery5"]["distinctEntities"] = cm["surgery"]["namedEntities"]
        hook["surgery5"]["entityMentions"] = cm["surgery"]["namedEntityMentions"]
        hook["surgery5"]["snapshotCapDistinctEntities"] = cm["snapshotCap"]["surgery"]["snapshotNames"]
        hook["surgery5"]["snapshotCapEntityMentions"] = cm["snapshotCap"]["surgery"]["snapshotMentions"]
        hook["surgery5"]["entityCountRule"] = "response_entities.json — D0 raw 응답별 entities[] 전체 집계 (질문당 20개 상한 목록은 63/156)"
        hook["wide"]["distinctEntities"] = cm["wide"]["namedEntities"]
        hook["wide"]["entityMentions"] = cm["wide"]["namedEntityMentions"]
        hook["wide"]["snapshotCapDistinctEntities"] = cm["wide"]["snapshotCapNames"]
        hook["wide"]["snapshotCapEntityMentions"] = cm["wide"]["snapshotCapMentions"]
        hook["wide"]["entityCountRule"] = "response_entities.json — D0 raw 응답별 entities[] 전체 집계 (질문당 20개 상한 목록은 172/422)"

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

    print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")
    print("snippets by slug:", {k: len(v) for k, v in snippets_by_slug.items()})
    print("regions:", len(regions_out), "body parts:", len(body_out))


if __name__ == "__main__":
    main()
