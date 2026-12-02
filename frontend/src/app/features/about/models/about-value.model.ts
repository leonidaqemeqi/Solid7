import type { IconName } from '../../../shared/ui/app-icon/icon-registry';

export interface AboutValue {
  readonly title: string;
  readonly detail: string;
  readonly icon: IconName;
}
