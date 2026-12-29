import { Link } from '../lib/router';
import { QBlock } from './QBlock';

export function BodyDossier({ part }: { part: any }) {
  return (
    <div className="dossier" id="dossier" aria-live="polite">
      <div className="dossier-head">
        <div className="dossier-title-wrap">
          <p className="kicker">선택한 부위 · {part.questions.length}개 질문</p>
          <h3 className="dossier-title">{part.label}</h3>
        </div>
        <dl className="dossier-stats">
          <div>
            <dt>AI 답</dt>
            <dd>{part.answers}편</dd>
          </div>
          <div>
            <dt>재활 낱말 쓴 답</dt>
            <dd>{part.any}편</dd>
          </div>
          <div className={part.named > 0 ? 'hot' : ''}>
            <dt>본문에 재활 시설명 나온 답</dt>
            <dd>{part.named}편</dd>
          </div>
        </dl>
      </div>

      <div className="dossier-questions">
        {part.questions.map((q: any) => (
          <QBlock key={q.slug} q={q} variant="compact" />
        ))}
      </div>

      <div className="dossier-foot">
        <Link className="btn" to={`/body/${part.id}/`}>
          {part.label} 상세 차트 보기 →
        </Link>
        <a className="btn primary" href="#timeline">
          이 부위로 퇴원 체크 보기 ↓
        </a>
      </div>
    </div>
  );
}
