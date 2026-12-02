import type { IconName } from '../../../shared/ui/app-icon/icon-registry';

export interface Metric {
  icon: IconName;
  value: number;
  label: string;
  prefix?: string;
  suffix?: string;
}
