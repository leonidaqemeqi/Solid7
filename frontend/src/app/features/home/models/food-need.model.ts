import type { IconName } from '../../../shared/ui/app-icon/icon-registry';

export interface Need {
  title: string;
  area: string;
  description: string;
  icon: IconName;
  image: { src: string; width: number; height: number; focus: string };
  current: number;
  target: number;
  unit: 'kg' | 'unità';
}
