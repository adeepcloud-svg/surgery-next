import type { KeyboardEvent } from 'react';
import { BODY_PARTS } from '../lib/data';

interface JointGeom {
  id: string;
  cx: number;
  cy: number;
  zone: { cx: number; cy: number; rx: number; ry: number };
  labelX: number;
  labelY: number;
  countY: number;
  anchor: 'start' | 'end';
}

const JOINTS: JointGeom[] = [
  { id: 'neck', cx: 200, cy: 100, zone: { cx: 200, cy: 104, rx: 25, ry: 20 }, labelX: 238, labelY: 92, countY: 106, anchor: 'start' },
  { id: 'shoulder', cx: 250, cy: 148, zone: { cx: 247, cy: 150, rx: 37, ry: 30 }, labelX: 308, labelY: 142, countY: 156, anchor: 'start' },
  { id: 'back', cx: 200, cy: 256, zone: { cx: 200, cy: 258, rx: 42, ry: 48 }, labelX: 310, labelY: 240, countY: 254, anchor: 'start' },
  { id: 'wrist', cx: 288, cy: 284, zone: { cx: 288, cy: 288, rx: 21, ry: 30 }, labelX: 316, labelY: 302, countY: 316, anchor: 'start' },
  { id: 'hip', cx: 172, cy: 330, zone: { cx: 174, cy: 331, rx: 32, ry: 30 }, labelX: 88, labelY: 326, countY: 340, anchor: 'end' },
  { id: 'knee', cx: 224, cy: 430, zone: { cx: 224, cy: 432, rx: 27, ry: 32 }, labelX: 256, labelY: 428, countY: 442, anchor: 'start' },
  { id: 'ankle', cx: 220, cy: 522, zone: { cx: 220, cy: 523, rx: 22, ry: 22 }, labelX: 250, labelY: 522, countY: 536, anchor: 'start' },
];

// callout leader lines (from label side toward the joint) — subtle, print-chart style
const LEADERS: Record<string, [number, number, number, number]> = {
  neck: [234, 103, 216, 102],
  shoulder: [304, 148, 264, 148],
  back: [306, 246, 246, 255],
  wrist: [312, 300, 300, 294],
  hip: [92, 332, 148, 331],
  knee: [252, 432, 238, 431],
  ankle: [246, 526, 232, 523],
};

export function AnatomyFigure({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const part = (id: string) => BODY_PARTS.find((b) => b.id === id);
  const active = JOINTS.find((j) => j.id === selected);

  const handleKey = (e: KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(id);
    }
  };

  return (
    <svg className="anatomy" viewBox="8 10 412 560" role="group" aria-label="인체 뒤면 차트 — 일곱 관절을 눌러 부위별 AI 답변을 봅니다">
      <title>일곱 관절: 목, 어깨, 허리, 무릎, 발목, 손목, 고관절</title>

      {/* torso (back view) */}
      <path
        className="fig-shape"
        d="M 200,111 C 184,111 160,118 146,132 C 148,168 162,214 162,254 C 162,286 150,308 148,338 L 252,338 C 250,308 238,286 238,254 C 238,214 252,168 254,132 C 240,118 216,111 200,111 Z"
      />
      {/* spine + ribs, quiet */}
      <path className="fig-spine" d="M 200,124 L 200,330" />
      <g className="fig-ribs">
        <path d="M 200,142 C 178,142 164,152 159,170" />
        <path d="M 200,142 C 222,142 236,152 241,170" />
        <path d="M 200,161 C 180,161 167,170 163,187" />
        <path d="M 200,161 C 220,161 233,170 237,187" />
        <path d="M 200,180 C 182,180 171,188 168,203" />
        <path d="M 200,180 C 218,180 229,188 232,203" />
      </g>
      <g className="fig-vertebrae">
        {[134, 150, 168, 186, 204, 222, 240, 258, 276, 294, 312].map((y) => (
          <line key={y} x1={194} x2={206} y1={y} y2={y} />
        ))}
      </g>

      {/* neck */}
      <path className="limb-out" d="M 200,86 L 200,116" strokeWidth={20} />
      <path className="limb-in" d="M 200,86 L 200,116" strokeWidth={13} />
      {/* head */}
      <ellipse className="fig-shape" cx={200} cy={56} rx={26} ry={32} />
      <path className="fig-ear" d="M 173,58 C 168,60 168,66 174,67" />
      <path className="fig-ear" d="M 227,58 C 232,60 232,66 226,67" />

      {/* arms */}
      <path className="limb-out" d="M 152,138 C 132,176 120,232 113,278 L 111,292" strokeWidth={24} />
      <path className="limb-in" d="M 152,138 C 132,176 120,232 113,278 L 111,292" strokeWidth={17} />
      <path className="limb-out" d="M 248,138 C 268,176 280,232 287,278 L 289,292" strokeWidth={24} />
      <path className="limb-in" d="M 248,138 C 268,176 280,232 287,278 L 289,292" strokeWidth={17} />
      <ellipse className="fig-shape" cx={110} cy={307} rx={9} ry={15} />
      <ellipse className="fig-shape" cx={290} cy={307} rx={9} ry={15} />

      {/* legs */}
      <path className="limb-out" d="M 176,336 L 175,430 L 179,524" strokeWidth={30} />
      <path className="limb-in" d="M 176,336 L 175,430 L 179,524" strokeWidth={23} />
      <path className="limb-out" d="M 224,336 L 225,430 L 221,524" strokeWidth={30} />
      <path className="limb-in" d="M 224,336 L 225,430 L 221,524" strokeWidth={23} />
      <path className="limb-out" d="M 179,525 L 164,540" strokeWidth={24} />
      <path className="limb-in" d="M 179,525 L 164,540" strokeWidth={17} />
      <path className="limb-out" d="M 221,525 L 236,540" strokeWidth={24} />
      <path className="limb-in" d="M 221,525 L 236,540" strokeWidth={17} />

      {/* active zone */}
      {active && (
        <g className="zone-group" aria-hidden="true">
          <ellipse className="joint-zone" cx={active.zone.cx} cy={active.zone.cy} rx={active.zone.rx} ry={active.zone.ry} />
          <ellipse className="joint-zone-ring" cx={active.zone.cx} cy={active.zone.cy} rx={active.zone.rx} ry={active.zone.ry} />
        </g>
      )}

      {/* callout leaders */}
      <g className="joint-leaders" aria-hidden="true">
        {JOINTS.map((j) => {
          const [x1, y1, x2, y2] = LEADERS[j.id];
          return <line key={j.id} className={`joint-leader ${selected === j.id ? 'on' : ''}`} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </g>

      {/* joints */}
      {JOINTS.map((j) => {
        const p = part(j.id);
        const isActive = selected === j.id;
        const sub = `${p.any}/${p.answers}${p.named > 0 ? ` · 이름 ${p.named}` : ' · 이름 0'}`;
        return (
          <g
            key={j.id}
            className={`joint ${isActive ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`${p.label} — AI 답 ${p.answers}편 중 재활 낱말이 나온 답 ${p.any}편, 답변 본문에 재활 시설 이름이 나온 답 ${p.named}편`}
            aria-pressed={isActive}
            onClick={() => onSelect(j.id)}
            onKeyDown={(e) => handleKey(e, j.id)}
          >
            <circle className="joint-hit" cx={j.cx} cy={j.cy} r={33} />
            {isActive && <circle className="joint-pulse" cx={j.cx} cy={j.cy} r={17} />}
            <circle className="joint-ring" cx={j.cx} cy={j.cy} r={isActive ? 9 : 6} />
            <circle className="joint-core" cx={j.cx} cy={j.cy} r={isActive ? 3.4 : 2.2} />
            <text className={`joint-label ${isActive ? 'on' : ''}`} x={j.labelX} y={j.labelY} textAnchor={j.anchor}>
              {p.label}
            </text>
            <text className={`joint-count ${isActive ? 'on' : ''} ${p.named > 0 ? 'has' : ''}`} x={j.labelX} y={j.countY} textAnchor={j.anchor}>
              {sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
