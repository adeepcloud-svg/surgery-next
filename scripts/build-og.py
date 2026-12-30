#!/usr/bin/env python3
"""Generate real static 1200×630 PNG share images for every route (public/og/*.png).

Rendered with Pillow + Noto Sans/Serif CJK KR (no network). Run after build-crossmatch.py:

    python3 scripts/build-og.py

Outputs (wired per-route in scripts/prerender.mjs via <meta property="og:image">):
    public/og/home.png, facilities.png, evidence.png, regions.png
    public/og/body-<id>.png        (7 body charts)
    public/og/q-<slug>.png         (31 question pages)

Font paths can be overridden with OG_FONT_SANS / OG_FONT_BOLD / OG_FONT_SERIF.
"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "og"

W, H = 1200, 630
PAPER = (244, 239, 230)
SHEET = (250, 246, 238)
INK = (27, 27, 26)
INK2 = (59, 57, 52)
INK3 = (111, 106, 96)
RED = (184, 58, 45)
SLATE = (44, 74, 110)
RULE = (199, 188, 168)
WARN = (138, 90, 6)
GOODBG = (232, 238, 244)
REDBG = (251, 243, 241)

FONT_CANDIDATES_SANS = [
    os.environ.get("OG_FONT_SANS", ""),
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/workspace/tmp/fonts/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
]
FONT_CANDIDATES_BOLD = [
    os.environ.get("OG_FONT_BOLD", ""),
    "/workspace/tmp/fonts/NotoSansCJKkr-Bold.otf",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
]
FONT_CANDIDATES_SERIF = [
    os.environ.get("OG_FONT_SERIF", ""),
    "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
    "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/workspace/tmp/fonts/NotoSansCJKkr-Regular.otf",
]


def pick(paths):
    for p in paths:
        if p and Path(p).exists():
            return p
    sys.exit("No Korean font found. Set OG_FONT_SANS / OG_FONT_BOLD / OG_FONT_SERIF.")


F_SANS = pick(FONT_CANDIDATES_SANS)
F_BOLD = pick(FONT_CANDIDATES_BOLD)
F_SERIF = pick(FONT_CANDIDATES_SERIF)

_cache = {}


def font(path, size):
    k = (path, size)
    if k not in _cache:
        _cache[k] = ImageFont.truetype(path, size)
    return _cache[k]


def text_w(draw, s, f):
    return draw.textlength(s, font=f)


def wrap(draw, text, f, max_w):
    """Greedy wrap on spaces; long tokens are split by character."""
    out = []
    for para in text.split("\n"):
        words = para.split(" ")
        line = ""
        for w in words:
            cand = w if not line else line + " " + w
            if text_w(draw, cand, f) <= max_w:
                line = cand
                continue
            if line:
                out.append(line)
                line = ""
            while text_w(draw, w, f) > max_w and len(w) > 1:
                # find longest prefix that fits
                n = len(w)
                while n > 1 and text_w(draw, w[:n], f) > max_w:
                    n -= 1
                out.append(w[:n])
                w = w[n:]
            line = w
        out.append(line)
    return out


def fit_title(draw, text, max_w, max_lines=3, start=58, minimum=34):
    size = start
    while size >= minimum:
        f = font(F_SERIF, size)
        lines = wrap(draw, text, f, max_w)
        if len(lines) <= max_lines and all(text_w(draw, ln, f) <= max_w for ln in lines):
            return f, lines, size
        size -= 2
    f = font(F_SERIF, minimum)
    return f, wrap(draw, text, f, max_w)[:max_lines], minimum


def base(kicker, right_label):
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)
    # frame
    d.rectangle([26, 26, W - 27, H - 27], outline=INK, width=3)
    # header
    d.text((62, 52), kicker, font=font(F_BOLD, 22), fill=RED)
    f = font(F_SANS, 19)
    tw = text_w(d, right_label, f)
    d.text((W - 62 - tw, 55), right_label, font=f, fill=INK3)
    d.line([62, 96, W - 62, 96], fill=INK, width=2)
    return img, d


def stat_cell(d, x, y, w, big, label, color=INK):
    d.text((x, y), big, font=font(F_SERIF, 52), fill=color)
    bw = text_w(d, big, font(F_SERIF, 52))
    f = font(F_SANS, 17)
    lines = wrap(d, label, f, w - bw - 14)
    ty = y + 14
    for ln in lines[:2]:
        d.text((x + bw + 14, ty), ln, font=f, fill=INK2)
        ty += 24
    return lines


def footer(d, text):
    f = font(F_SANS, 15)
    d.line([62, 566, W - 62, 566], fill=RULE, width=1)
    d.text((62, 578), text, font=f, fill=INK3)


def save(img, name):
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / name
    # quantize to keep static PNGs small while sharp (text/illustration palette)
    img.convert("P", palette=Image.ADAPTIVE, colors=128).save(p, optimize=True)
    return p


def make_topic(name, kicker, title, sub, stats, foot):
    """stats: list of (big, label, color) — up to 3"""
    img, d = base(kicker, "GenRank 2026-12-27 · 방법론 7.3 · 수술 다음")
    f, lines, size = fit_title(d, title, W - 124, 3, 56, 34)
    y = 122
    for ln in lines:
        d.text((62, y), ln, font=f, fill=INK)
        y += int(size * 1.24)
    # sub
    y_sub = y + 8
    fs = font(F_SANS, 22)
    sub_lines = wrap(d, sub, fs, W - 124)
    for ln in sub_lines[:2]:
        d.text((62, y_sub), ln, font=fs, fill=INK2)
        y_sub += 30
    # stats band
    sy = 470
    if len(stats) >= 3:
        colw = (W - 124) // 3
    else:
        colw = (W - 124) // max(1, len(stats))
    for i, (big, label, color) in enumerate(stats[:3]):
        x = 62 + i * colw
        if i > 0:
            d.line([x - 14, sy + 4, x - 14, sy + 62], fill=RULE, width=1)
        stat_cell(d, x, sy, colw - 20, big, label, color)
    footer(d, foot)
    return save(img, name)


def main():
    app = json.loads((ROOT / "src" / "data" / "app-data.json").read_text(encoding="utf-8"))
    cm = json.loads((ROOT / "src" / "data" / "crossmatch.json").read_text(encoding="utf-8"))
    qidx = json.loads((ROOT / "src" / "data" / "questions-index.json").read_text(encoding="utf-8"))
    fac = json.loads((ROOT / "src" / "data" / "facilities.json").read_text(encoding="utf-8"))["meta"]
    s5 = app["hook"]["surgery5"]
    wd = app["hook"]["wide"]
    cs = cm["surgery"]
    ai = cm["aiRecords"]
    kr = lambda n: f"{n:,}"

    files = []
    # ---- home ----
    files.append(make_topic(
        "home.png",
        "반전 검증 · ‘이름’이 아니라 ‘진료과’를 봤다",
        f"‘재활’이라는 이름이 붙은 곳은 0곳 —\n심평원 등재 기관명 단일 일치 후보 {cs['matchedSingle']}개",
        f"수술 질문 5개 × AI 6곳 = {s5['N']}편 · 재활 언급 {s5['any']}/{s5['N']} · 답변 본문 시설 이름 {s5['namedAnswers']}/{s5['N']} · "
        f"AI가 부른 고유 엔티티 {cs['namedEntities']}개를 심평원 {kr(fac['count'])}곳과 공백 제거 이름 대조",
        [("0곳", "이름에 ‘재활’ 포함", RED), (f"{cs['matchedSingle']}개", "심평원 등재 기관명 단일 일치 후보", SLATE),
         (f"{cs['ambiguousNameCount']}개", f"동명 복수 후보(주소 확인 필요) · 일치 없음 {cs['noNameMatch']}", INK)],
        "출처: GenRank.com (2026-12-27, 방법론 7.3) · 건강보험심사평가원 「전국 병의원 및 약국 현황」 2026.9 · 재현 scripts/build-crossmatch.py",
    ))
    # ---- facilities ----
    files.append(make_topic(
        "facilities.png",
        "지역별 재활·물리치료 기관 찾기 · 심평원 공공데이터",
        f"AI는 ‘재활’이라는 이름의 시설을 0곳 댔다.\n심평원 등재 기관명 단일 일치 후보 {cs['matchedSingle']}개.\n심평원에는 {kr(fac['count'])}곳이 있다.",
        f"시·도·시·군·구·수술·재활 유형 필터 · 전화·지도 연결 · AI 기록 기관명·지역 일치 {fac['aiIdentified']} · 단일 명칭 후보 {fac['aiSingleCandidate']} · 동명 복수 후보 {fac['aiAmbiguousRows']}행(주소 확인 필요) · 데이터 부족 {fac['aiInsufficientRows']}행",
        [(f"{cs['matchedSingle']}개", "심평원 등재 기관명 단일 일치 후보", SLATE), (kr(fac['count']), "심평원 재활의학과 등재 의료기관 (전국 모집단)", INK),
         (f"{ai['flaggedRows']}행", f"AI 기록 5분류 합계 (대조 전 {ai['rowsBefore']}행 · 동명 {ai['homonymRowsBefore']}행 점검)", INK)],
        "출처: 건강보험심사평가원 「전국 병의원 및 약국 현황」 2026.9 (data.go.kr/15051059) · GenRank.com · AI 답변 본문 언급 아님",
    ))
    # ---- evidence ----
    files.append(make_topic(
        "evidence.png",
        "근거 · 방법론 · 한계",
        f"‘재활’ 이름 0곳 vs 단일 명칭 후보 {cs['matchedSingle']}개\n{cs['namedEntities']}개 엔티티를 심평원 {kr(fac['count'])}곳과 대조한 기록",
        f"공백만 제거한 이름 완전 일치 · 별칭 매칭 안 함 · 단일 명칭 후보 {cs['matchedSingle']} · 동명 복수 후보 {cs['ambiguousNameCount']} · 일치 없음 {cs['noNameMatch']} · "
        f"질문 15개 90편 중 재활 언급 {wd['any']}/90 · 본문 시설 이름 {wd['named']}/90",
        [(f"{cs['matchedSingle']}개", "심평원 재활의학과 등재 단일 명칭 후보", SLATE), (f"{cs['namedEntities']}개", f"AI가 부른 고유 엔티티 (언급 {cs['namedEntityMentions']}회)", INK),
         (f"{ai['flaggedRows']}행", f"AI 기록 5분류 (식별 {ai['classification']['identified']}·후보 {ai['classification']['singleCandidate']}·복수 {ai['classification']['ambiguous']}·부족 {ai['classification']['insufficient']})", INK)],
        "출처: GenRank.com (2026-12-27, 방법론 7.3) · 건강보험심사평가원 2026.9 · 모든 수치 재현 가능 (npm test)",
    ))
    # ---- regions index ----
    files.append(make_topic(
        "regions.png",
        "전국 72개 지역 · 정형외과 지역 질문",
        "내 동네 정형외과, AI는 어떤 병원을 이름으로 불렀나\n지역 72곳의 AI 답변과 재활 공백",
        f"정형외과 지역 질문 72곳 432답 중 재활 언급 {app['hook']['regional']['orth']['any']}답 · 답변 본문에 재활 시설 이름이 나온 답 {app['hook']['regional']['orth']['namedAnswers']}답",
        [("72곳", "지역 정형외과 질문", INK), ("432답", "AI 6곳 × 72개 지역", INK), ("0답", "본문에 ‘재활’ 시설 이름 (정형외과 지역)", RED)],
        "출처: GenRank.com · 측정 주 2026-12-27 (방법론 7.3) · 재활의학과 등재 기관은 /facilities/에서 찾기",
    ))
    # ---- body charts ----
    for b in app["bodyParts"]:
        files.append(make_topic(
            f"body-{b['id']}.png",
            f"부위별 상세 차트 · {b['label']}",
            f"{b['label']} 수술 후 재활 — AI는 재활 시설 이름을 댔나",
            f"질문 {b['questionCount']}개 · AI 답 {b['answers']}편 · 재활 관련 낱말 {b['any']}편 · 답변 본문에 재활 시설 이름이 나온 답 {b['named']}편",
            [(f"{b['any']}/{b['answers']}", "재활·물리·도수 언급", INK), (f"{b['named']}/{b['answers']}", "답변 본문에 재활 시설 이름", RED if b['named'] == 0 else INK),
             (f"{b['questionCount']}개", "질문", INK)],
            "출처: GenRank.com · 측정 주 2026-12-27 (방법론 7.3) · 심평원 공공데이터 재활의학과 7,501곳",
        ))
    # ---- per-question ----
    for q in qidx["questions"]:
        kicker = f"{q['catLabel']} · 질문별 근거 슬라이스" + (" · 수술 질문 5개 중 하나" if q["isSurgery"] else "")
        if q["crossmatch"]:
            cmq = q["crossmatch"]
            sub = (f"AI 6곳 답 {q['answers']}편 · 재활 언급 {q['any']}편 · 본문 시설 이름 {q['named']}편 — "
                   f"이 질문의 엔티티 {cmq['names']}개 중 ‘재활’ 이름 0곳, 심평원 재활의학과 등재 단일 명칭 일치 {len(cmq['confirmed'])}곳 · "
                   f"동명 복수 후보 {len(cmq['ambiguous'])} · 명칭 불일치 {cmq['noMatch']}")
            stats = [(f"0/{q['answers']}", "답변 본문에 재활 시설 이름", RED),
                     (f"{len(cmq['confirmed'])}곳", "심평원 등재 기관명 단일 일치 후보", SLATE),
                     (f"{q['any']}/{q['answers']}", "재활 관련 낱말 언급", INK)]
        else:
            sub = (f"AI 6곳 답 {q['answers']}편 · 재활 언급 {q['any']}편({round(q['any']/q['answers']*100, 1)}%) · "
                   f"답변 본문에 재활 시설 이름이 나온 답 {q['named']}편 · 이번 주 이름을 부른 엔티티 {len(q['entities'])}개")
            stats = [(f"{q['named']}/{q['answers']}", "답변 본문에 재활 시설 이름", RED if q['named'] == 0 else INK),
                     (f"{q['any']}/{q['answers']}", "재활 관련 낱말 언급", INK),
                     (f"{len(q['entities'])}개", "AI가 이름을 부른 고유 엔티티", INK)]
        files.append(make_topic(
            f"q-{q['slug']}.png",
            kicker,
            f"“{q['text']}”",
            sub,
            stats,
            f"출처: GenRank.com · 측정 주 {q['weekStart']} (방법론 {q['methodology']}) · 수술 다음 /q/{q['slug']}/",
        ))

    print(f"wrote {len(files)} OG images to {OUT.relative_to(ROOT)}/ (1200×630)")
    sizes = [p.stat().st_size for p in files]
    print(f"total {sum(sizes)/1024:.0f} KB · avg {sum(sizes)/len(sizes)/1024:.1f} KB")


if __name__ == "__main__":
    main()
