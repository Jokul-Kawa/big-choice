// No-AI sentence reader for Pack 2 (考研 / 考公 / 直接工作), manual 7.1 "sentence patterns" and 8.5.
// Picks the pack, the worlds the player named, and only what the player actually said (stage, family
// support, city), each with its quote. Everything else stays a guess.
import type { Tier } from '../locale-cn.ts';
import type { FamilySupport } from '../locale-cn.ts';
import { readJobSentence } from './jobSentence.ts';
import type { StudyStage, StudyWorldInput } from './study.ts';

export interface StudyReading {
  isStudy: boolean;
  kinds: StudyWorldInput['kind'][]; // worlds named in the sentence (all three if fewer than two were named)
  stage?: { value: StudyStage; quote: string };
  family?: { value: FamilySupport; quote: string };
  cityTier?: Tier;
  city?: string;
  quotes: string[];
}

const POSTGRAD = /考研|读研|研究生|保研|硕士|二战|上岸.*研/;
const CIVIL = /考公|公务员|考编|编制|国考|省考|选调|体制内|事业单位|铁饭碗/;
const WORK = /直接工作|工作|就业|找工作|上班|打工|offer|秋招|春招/i;
const STUDY_HINT = /大[一二三四]|应届|毕业|学生|本科|专科|考研|读研|研究生/;
// Words that mean the player already has a job: then "考公" is a job change (Pack 1), not Pack 2.
const JOB_CONTEXT = /大厂|国企|央企|跳槽|干了|公司|工资|月薪|年包|离职|辞职/;

export function readStudySentence(s: string): StudyReading {
  const r: StudyReading = { isStudy: false, kinds: [], quotes: [] };
  const hasPost = POSTGRAD.test(s), hasCivil = CIVIL.test(s);
  // Work is only a world when it is offered as an alternative, not as the job-pack context ("在大厂工作").
  const hasWork = WORK.test(s) && (hasPost || hasCivil);
  r.isStudy = (hasPost || hasCivil) && (STUDY_HINT.test(s) || !JOB_CONTEXT.test(s));
  const named: StudyWorldInput['kind'][] = [];
  if (hasPost) named.push('postgrad');
  if (hasCivil) named.push('civil');
  if (hasWork) named.push('work');
  r.kinds = named.length >= 2 ? named : ['postgrad', 'civil', 'work'];

  const st = s.match(/大一|大二|大三|大四|应届|已经毕业|毕业了?(?:半年|[一两二三四五\d]+年?)|往届|毕业生|工作了?(?:半年|[一两二三四五\d]+年)/);
  if (st) {
    const q = st[0];
    const value: StudyStage = q === '大一' || q === '大二' || q === '大三' ? 'junior' : q === '大四' || q === '应届' ? 'senior' : 'graduated';
    r.stage = { value, quote: q };
    r.quotes.push(q);
  }
  const fam = s.match(/家里(?:条件)?(?:一般|不好|困难|没钱|靠不上|不给钱|不支持|不帮)|靠自己|家里(?:能|可以)?帮一点|家里(?:能|愿意|可以)?(?:支持|养|供)|家里有(?:点)?钱/);
  if (fam) {
    const q = fam[0];
    const value: FamilySupport = /一般|不好|困难|没钱|靠不上|不给钱|不支持|不帮|靠自己/.test(q) ? 'none' : /帮一点/.test(q) ? 'some' : 'yes';
    r.family = { value, quote: q };
    r.quotes.push(q);
  }
  const job = readJobSentence(s);
  if (job.cityTier) { r.cityTier = job.cityTier; r.city = job.city; r.quotes.push(job.city!); }
  return r;
}
