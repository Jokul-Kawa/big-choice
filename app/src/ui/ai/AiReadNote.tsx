// One line in the setup's "what I understood" panel saying what the AI sentence reader is doing.
import { useGame } from '../../state/game.ts';
import { useSetup } from '../setup/setupStore.ts';
import { useStudySetup } from '../setup/studySetupStore.ts';
import { useHousingSetup } from '../setup/housingSetupStore.ts';
import { useCustomSetup } from '../setup/customSetupStore.ts';
import { matchCustomTemplate } from '../../content/packs/customTemplates.ts';
import { HELP_LINE } from '../../content/copy.ts';
import { AiSettingsLink } from './AiSettings.tsx';
import './ai.css';

const PACK_NAME: Record<string, string> = { study: '考研 / 考公 / 工作', housing: '租房还是买房', custom: '自定义决定' };

export function AiReadNote() {
  const ai = useSetup((s) => s.ai);
  const sentence = useSetup((s) => s.sentence);
  const skip = useSetup((s) => s.skipAi);
  const go = useGame((s) => s.go);
  const beginStudy = useStudySetup((s) => s.begin);
  const beginHousing = useHousingSetup((s) => s.begin);
  const beginCustom = useCustomSetup((s) => s.begin);
  const switchPack = (pack: string) => {
    if (pack === 'study') { beginStudy(sentence); go('studySetup'); }
    else if (pack === 'housing') { beginHousing(sentence); go('setup_housing'); }
    else { const tpl = matchCustomTemplate(sentence); beginCustom(tpl?.id ?? 'blank', sentence); go('setup'); }
  };
  if (ai.status === 'crisis') return <p className="help-line" role="alert">{HELP_LINE}</p>;
  if (ai.status === 'off') return <p className="ai-read muted">这是系统自动识别的。<AiSettingsLink label="开启 AI 理解得更准" /></p>;
  if (ai.status === 'reading') {
    return (
      <p className="ai-read" role="status">
        <span className="spinner-s" aria-hidden="true" /> AI 正在理解你的话…（下面已先粗略填好，不等也能直接开始）
        <button className="link" onClick={skip}>跳过</button>
      </p>
    );
  }
  if (ai.status === 'done') {
    return (
      <p className="ai-read muted" role="status">
        🤖 AI 识别出 {ai.kept} 条你提到的信息{ai.dropped > 0 ? `（另有 ${ai.dropped} 条在原话里没依据，已自动忽略）` : ''}。
        {ai.pack && ai.pack !== 'job' && (
          <> 你问的更像「{PACK_NAME[ai.pack] ?? ai.pack}」：<button className="link" onClick={() => switchPack(ai.pack!)}>切到这个主题 →</button></>
        )}
      </p>
    );
  }
  return (
    <p className="ai-read muted" role="status">
      {ai.status === 'skipped' ? '已跳过 AI，' : `AI 这次没连上（${ai.message ?? ''}），`}先按系统自动识别的结果继续。
      {ai.status !== 'skipped' && <> <AiSettingsLink label="查看额度或设置 →" /></>}
    </p>
  );
}
