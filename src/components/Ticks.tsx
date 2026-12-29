export function Ticks({ answers, any, named, label = true }: { answers: number; any: number; named: number; label?: boolean }) {
  const cells = (n: number, cls: string) =>
    Array.from({ length: answers }).map((_, i) => <span key={i} className={`tick ${i < n ? 'on' : ''} ${cls}`} />);
  return (
    <div
      className="ticks"
      role="img"
      aria-label={`AI 답 ${answers}편 중 재활·물리·도수치료 낱말이 나온 답 ${any}편, 이번 주 답변 본문에 재활 시설 이름이 직접 나온 답 ${named}편`}
    >
      <div className="tick-row">
        {label && <span className="tick-label">재활 낱말 쓴 답</span>}
        <span className="tick-cells">{cells(any, 'ink')}</span>
        <span className="tick-val">
          {any}
          <span className="tick-den">/{answers}편</span>
        </span>
      </div>
      <div className="tick-row">
        {label && <span className="tick-label">재활 시설 이름 나온 답</span>}
        <span className="tick-cells">{cells(named, 'red')}</span>
        <span className="tick-val red">
          {named}
          <span className="tick-den">/{answers}편</span>
        </span>
      </div>
    </div>
  );
}
