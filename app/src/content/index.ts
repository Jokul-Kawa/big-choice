import type { Content } from '../engine/types.ts';
import { LOCALE_CN } from './locale-cn.ts';
import { JOB_KEY_MOMENTS } from './packs/job.ts';
import { STUDY_KEY_MOMENTS } from './packs/study.ts';
import { HOUSING_KEY_MOMENTS } from './packs/housing.ts';
import { CUSTOM_KEY_MOMENTS } from './packs/custom.ts';

export const CONTENT: Content = { keyMoments: { ...JOB_KEY_MOMENTS, ...STUDY_KEY_MOMENTS, ...HOUSING_KEY_MOMENTS, ...CUSTOM_KEY_MOMENTS }, locale: LOCALE_CN };
