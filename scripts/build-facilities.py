#!/usr/bin/env python3
"""Build the public rehabilitation-facility directory (src/data/facilities.json)
from the Health Insurance Review & Assessment Service (HIRA) open dataset.

Source (verified, public, free):
  건강보험심사평가원 「전국 병의원 및 약국 현황」 (2026-09-30 추출, 2026-10-19 등록)
  https://www.data.go.kr/data/15051059/fileData.do
  License: 공공저작물 출처표시 (제1유형). 상업적 이용·2차적 저작물 허용.

What we keep (no invented names, numbers or addresses):
  - 의료기관별상세정보서비스_03_진료과목정보: 진료과목코드명 == '재활의학과' (양방)
  - joined by 암호화요양기호 to 병원정보서비스 (name, 종별, 주소, 전화, 좌표, 홈페이지)
  - 시설정보: 물리치료실병상수
  - 전문병원지정분야: 검색코드명 (관절·척추·뇌혈관·수지접합 등, designated specialist hospitals only)

What we do NOT claim:
  - 이 목록은 품질·실력 순위가 아니다. 재활의학과를 진료과목으로 등재한 기관을 그대로 나열한다.
  - 부위별(무릎/어깨 등) 세부 전문 분야는 이 공공데이터에 없다.
  - 한방재활의학과(한의원·한방병원)는 이 앱의 수술 후 양방 재활 맥락에서 제외했다.

Usage:
  python3 scripts/build-facilities.py --src /path/to/hira_csv_dir
  python3 scripts/build-facilities.py --zip /path/to/전국 병의원 및 약국 현황 2026.9.zip
  python3 scripts/build-facilities.py --download     # data.go.kr에서 최신 zip 시도
"""
import argparse
import collections
import csv
import io
import json
import re
import sys
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "facilities.json"
APP_DATA = ROOT / "src" / "data" / "app-data.json"

META = {
    "source": "건강보험심사평가원 「전국 병의원 및 약국 현황」",
    "provider": "건강보험심사평가원",
    "dataset_title": "전국 병의원 및 약국 현황 2026.9",
    "as_of": "2026-09-30",
    "registered": "2026-10-19",
    "downloaded": "2026-12-30",
    "url": "https://www.data.go.kr/data/15051059/fileData.do",
    "license": "공공저작물 출처표시 제1유형 (상업적 이용·2차적 저작물 허용)",
    "criteria": "진료과목에 ‘재활의학과’를 둔 의료기관 (양방). 한방재활의학과·약국·치과 제외",
    "limitations": [
        "이 목록은 진료 품질·실력 순위가 아닙니다. 심평원 공공데이터에 진료과목 ‘재활의학과’가 등재된 기관을 그대로 보여 줍니다.",
        "2026-09-30 기준 분기 추출 자료입니다. 개원·폐업·전화번호·진료시간은 그 뒤 달라졌을 수 있어 방문 전 기관에 전화로 확인해야 합니다.",
        "부위(무릎·어깨·척추 등)별 세부 전문 분야는 이 공공데이터에 없습니다. ‘전문병원 지정 분야’는 지정받은 소수 기관에만 있는 항목입니다.",
        "‘과목별 전문의수’는 공공데이터 신고값으로, 재활의학과 전문의가 있어도 0으로 기재된 기관이 많아 필터로 쓰지 않았습니다.",
        "AI(GenRank.com) 기록 대조 표시는 기관 이름 문자열을 공백 제거 후 완전 일치로 비교합니다. 같은 이름의 기관이 여러 곳이면 GenRank 지역 문맥(시·도/시·군·구)으로 1곳만 남을 때만 확정(ai=1)하고, 갈리지 않으면 ‘복수 후보(주소 확인 필요)’(ai=2)로 표시합니다. 별칭·법인명 차이는 일치로 보지 않습니다.",
        "한방재활의학과(한의원·한방병원)는 제외했습니다. 이 앱은 수술 후 양방 재활의학과 진료를 다룹니다.",
    ],
}

NON_WESTERN_EXCLUDE = {"한방재활의학과"}


def decode(raw: bytes) -> str:
    for enc in ("utf-8-sig", "cp949", "euc-kr"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("cp949", errors="replace")


def read_csv_dir(src: Path, needle: str):
    for p in sorted(src.glob("*.csv")):
        if needle in p.name:
            with open(p, "rb") as fh:
                txt = decode(fh.read())
            return list(csv.DictReader(io.StringIO(txt)))
    raise FileNotFoundError(f"CSV containing '{needle}' not found in {src}")


def read_zip(zip_path: Path):
    names = {}
    with zipfile.ZipFile(zip_path) as z:
        for info in z.infolist():
            if info.filename.lower().endswith(".csv"):
                names[info.filename] = z.read(info)
    return names


def load_tables(source: Path):
    if source.is_dir():
        return {
            "hosp": read_csv_dir(source, "병원정보서비스"),
            "subj": read_csv_dir(source, "진료과목정보"),
            "fac": read_csv_dir(source, "시설정보"),
            "spec": read_csv_dir(source, "전문병원지정분야"),
        }
    blobs = read_zip(source)
    tables = {}
    for key, needle in (
        ("hosp", "병원정보서비스"),
        ("subj", "진료과목정보"),
        ("fac", "시설정보"),
        ("spec", "전문병원지정분야"),
    ):
        for name, raw in blobs.items():
            if needle in name:
                tables[key] = list(csv.DictReader(io.StringIO(decode(raw))))
                break
        else:
            raise FileNotFoundError(f"{needle} CSV not found inside {source}")
    return tables


def download_zip(dest: Path):
    """Try the public data.go.kr file-download flow (no login, no key)."""
    ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
    pk = "15051059"
    detail = "uddi:e1fd9796-73e3-417a-80ff-c082d9fa080f"
    body = urllib.parse.urlencode(
        {
            "publicDataPk": pk,
            "publicDataDetailPk": detail,
            "atchFileId": "",
            "fileDetailSn": "1",
            "publicDataTyCode": "PR0051",
        }
    ).encode()
    req = urllib.request.Request(
        "https://www.data.go.kr/tcs/dss/selectFileDataDownload.do",
        data=body,
        headers={
            "User-Agent": ua,
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": f"https://www.data.go.kr/data/{pk}/fileData.do",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as res:
        info = json.loads(res.read().decode("utf-8"))
    atch = info.get("atchFileId")
    sn = info.get("fileDetailSn", "1")
    data_nm = info.get("dataSetFileDetailInfo", {}).get("dataNm", "hira_facilities")
    if not atch:
        raise RuntimeError("data.go.kr did not return an atchFileId — download the zip manually from " + META["url"])
    url = (
        "https://www.data.go.kr/cmm/cmm/fileDownload.do?"
        + urllib.parse.urlencode({"atchFileId": atch, "fileDetailSn": sn, "dataNm": data_nm})
    )
    req2 = urllib.request.Request(url, headers={"User-Agent": ua, "Referer": f"https://www.data.go.kr/data/{pk}/fileData.do"})
    with urllib.request.urlopen(req2, timeout=180) as res:
        dest.write_bytes(res.read())
    print(f"downloaded {dest} ({dest.stat().st_size / 1024 / 1024:.1f} MB)")


def norm_sido(sido: str, sgg: str) -> str:
    if sido == "전남광주":
        return "광주" if sgg.startswith("광주") else "전남"
    if sido == "세종시":
        return "세종"
    return sido


def norm_name(s: str) -> str:
    return re.sub(r"\s+", "", s or "")


def ai_rehab_sources():
    """GenRank.com stored-data rehab names → list of source tuples.

    ('region', slug) carries a region context used to disambiguate homonym clinics.
    Names are keyed by norm_name (whitespace removed) — the same rule as build-crossmatch.py.
    """
    src = collections.defaultdict(list)
    if not APP_DATA.exists():
        return src
    d = json.loads(APP_DATA.read_text(encoding="utf-8"))

    def add(n, item):
        if n and item not in src[norm_name(n)]:
            src[norm_name(n)].append(item)

    for r in d.get("regions", []):
        for n in r.get("namedRehab") or []:
            add(n, ("region", r["slug"]))
    for b in d.get("bodyParts", []):
        for q in b.get("questions", []):
            for n in q.get("namedRehab") or []:
                add(n, ("body", q["slug"]))
            for e in q.get("topEntities") or []:
                if "재활" in e.get("name", ""):
                    add(e["name"], ("bodyTop", q["slug"]))
    for k, rk in (d.get("rankings") or {}).items():
        for e in rk.get("rehab") or []:
            add(e.get("name", ""), ("rank", k))
    return src


# 시·도 → 앱 지역(72곳) 매칭 규칙. (hira_sido, sigungu prefix or '')
def app_region_rule(r):
    sido, name, level = r["sido"], r["name"], r["level"]
    if sido == "서울":
        return ("서울", "" if level == "sido" else name)
    if sido in ("부산", "대구", "인천", "대전", "광주", "울산"):
        if level == "sido":
            return (sido, "")
        pref = name if name.startswith(sido) else sido + name
        return (sido, pref)
    if sido == "세종":
        return ("세종", "")
    if sido == "제주":
        return ("제주", "")
    if sido == "경기":
        if level == "sido":
            return ("경기", "")
        toks = name.split()
        pref = toks[0][:-1] + (toks[1] if len(toks) > 1 else "")
        return ("경기", pref)
    if level == "sido":
        return (sido, "")
    pref = name[:-1] if name.endswith(("시", "군")) else name
    return (sido, pref)


def main():
    ap = argparse.ArgumentParser()
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--src", type=Path, help="directory with the extracted HIRA CSVs")
    src.add_argument("--zip", type=Path, help="the HIRA zip file")
    src.add_argument("--download", action="store_true", help="download latest zip from data.go.kr")
    args = ap.parse_args()

    if args.download:
        zpath = ROOT / "data" / "hira" / "hira_facilities_latest.zip"
        zpath.parent.mkdir(parents=True, exist_ok=True)
        download_zip(zpath)
        source = zpath
    else:
        source = args.src or args.zip

    tables = load_tables(source)
    hosp, subj, fac, spec = tables["hosp"], tables["subj"], tables["fac"], tables["spec"]
    print(f"hosp={len(hosp)} subj={len(subj)} fac={len(fac)} spec={len(spec)}")

    hby = {}
    for h in hosp:
        hby[h["암호화요양기호"]] = h
    fby = {f["암호화요양기호"]: f for f in fac}
    spec_by = collections.defaultdict(list)
    for s in spec:
        spec_by[s["암호화요양기호"]].append(s["검색코드명"])

    rehab = collections.defaultdict(list)
    for s in subj:
        if s["진료과목코드명"] == "재활의학과":
            rehab[s["암호화요양기호"]].append(s)

    ai_src = ai_rehab_sources()
    items = []
    for yk, rows in rehab.items():
        h = hby.get(yk)
        if not h:
            continue
        sgg_raw = h["시군구코드명"]
        sido = norm_sido(h["시도코드명"], sgg_raw)
        f = fby.get(yk, {})
        beds = int(f.get("물리치료실병상수") or 0)
        sp = spec_by.get(yk, [])
        specialist = sum(int(x.get("과목별 전문의수") or 0) for x in rows)
        try:
            x, y = round(float(h["좌표(X)"]), 6), round(float(h["좌표(Y)"]), 6)
        except (ValueError, KeyError):
            x, y = None, None
        items.append(
            {
                "n": h["요양기관명"].strip(),
                "s": sido,
                "g": sgg_raw,
                "l": h["종별코드명"].strip(),
                "a": h["주소"].strip(),
                "t": h["전화번호"].strip(),
                "x": x,
                "y": y,
                "h": (h["병원홈페이지"] or "").strip(),
                "b": beds,
                "sp": sp,
                "ai": 0,
                "sd": specialist,
            }
        )

    level_order = {"상급종합": 0, "종합병원": 1, "병원": 2, "요양병원": 3, "한방병원": 4, "정신병원": 5, "의원": 6}
    items.sort(key=lambda it: (level_order.get(it["l"], 9), it["s"], it["g"], it["n"]))

    # ---- AI 기록 이름 일치 + 동명 기관 해소 (build-crossmatch.py와 같은 규칙) ----
    # 규칙: 공백 제거 후 이름 완전 일치 → 심평원 기관이 1곳이면 확정(air='name').
    # 여러 곳이면 GenRank 지역 문맥(시·도/시·군·구)으로 1곳만 남을 때만 확정(air='region'),
    # 아니면 ai=2(air='homonym') '복수 후보(주소 확인 필요)'.
    region_rule = {}
    if APP_DATA.exists():
        d_app = json.loads(APP_DATA.read_text(encoding="utf-8"))
        for r in d_app.get("regions", []):
            region_rule[r["slug"]] = app_region_rule(r)
    by_ai_name = collections.defaultdict(list)
    for i, it in enumerate(items):
        by_ai_name[norm_name(it["n"])].append(i)
    flag = {}
    for name, idxs in by_ai_name.items():
        if name not in ai_src:
            continue
        if len(idxs) == 1:
            flag[idxs[0]] = (1, "name")
            continue
        hit_idx = set()
        for kind, slug in ai_src[name]:
            if kind != "region" or slug not in region_rule:
                continue
            hs, pref = region_rule[slug]
            for i in idxs:
                if items[i]["s"] == hs and (pref == "" or items[i]["g"].startswith(pref)):
                    hit_idx.add(i)
        if len(hit_idx) == 1:
            flag[next(iter(hit_idx))] = (1, "region")
        else:
            for i in idxs:
                flag[i] = (2, "homonym")
    for i, it in enumerate(items):
        v = flag.get(i)
        it["ai"] = v[0] if v else 0
        if v:
            it["air"] = v[1]
    ai_matched = sum(1 for it in items if it["ai"] == 1)
    ai_ambiguous_rows = sum(1 for it in items if it["ai"] == 2)
    ai_ambiguous_names = len({norm_name(it["n"]) for it in items if it["ai"] == 2})

    by_level = collections.Counter(it["l"] for it in items)
    by_sido = collections.Counter(it["s"] for it in items)
    sgg_map = {}
    for it in items:
        sgg_map.setdefault(it["s"], set()).add(it["g"])
    sgg = {s: sorted(v) for s, v in sgg_map.items()}
    sido_order = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"]
    sgg = {s: sgg[s] for s in sido_order if s in sgg}

    # app region (GenRank regional question 72곳) → HIRA filter prefix + count
    app_regions = []
    if APP_DATA.exists():
        d = json.loads(APP_DATA.read_text(encoding="utf-8"))
        for r in d.get("regions", []):
            hs, pref = app_region_rule(r)
            cnt = sum(1 for it in items if it["s"] == hs and (pref == "" or it["g"].startswith(pref)))
            app_regions.append({"slug": r["slug"], "name": r["name"], "sido": r["sido"], "hiraSido": hs, "prefix": pref, "count": cnt})

    # specialized fields present (exclude fields unrelated to musculoskeletal rehab in UI chips if needed)
    spec_counts = collections.Counter(x for it in items for x in it["sp"])

    out = {
        "meta": {
            **META,
            "count": len(items),
            "countNote": f"진료과목 ‘재활의학과’ 등재 의료기관 {len(items):,}곳 (한방재활의학과 제외)",
            "byLevel": dict(by_level.most_common()),
            "bySido": {s: by_sido.get(s, 0) for s in sido_order if by_sido.get(s)},
            "specialties": dict(spec_counts.most_common()),
            "aiMatched": ai_matched,
            "aiAmbiguousRows": ai_ambiguous_rows,
            "aiAmbiguousNames": ai_ambiguous_names,
            "aiMatchedNames": len({norm_name(it["n"]) for it in items if it["ai"] >= 1}),
            "aiRule": "GenRank.com 저장 데이터의 재활 시설 이름과 기관명을 공백 제거 후 완전 일치로 비교. 같은 이름의 심평원 기관이 여러 곳이면 GenRank 지역(시·도/시·군·구) 문맥으로 1곳만 남을 때만 확정(ai=1, air=region). 문맥으로 갈리지 않으면 ai=2(air=homonym) — ‘복수 후보(주소 확인 필요)’.",
            "aiMatchNote": "확정(ai=1): 이름 단독 일치 또는 지역 대조로 1곳 확정 %d곳 · 동명 복수 후보(ai=2): %d행(이름 %d개, 주소 확인 필요) — AI 답변 본문 언급 아님" % (ai_matched, ai_ambiguous_rows, ai_ambiguous_names),
            "bedsPositive": sum(1 for it in items if it["b"] > 0),
            "sidoOrder": sido_order,
        },
        "sgg": sgg,
        "appRegions": app_regions,
        "facilities": items,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.1f} KB) · facilities={len(items)} · aiMatched={ai_matched} · aiAmbiguousRows={ai_ambiguous_rows}")
    print("다음 단계: python3 scripts/build-crossmatch.py (교차대조·질문 인덱스 갱신)")
    print("byLevel:", dict(by_level))
    print("specialties:", dict(spec_counts))
    print("sgg:", {s: len(v) for s, v in sgg.items()})


if __name__ == "__main__":
    main()
