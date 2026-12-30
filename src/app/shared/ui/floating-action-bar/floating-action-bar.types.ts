import { AppIconName } from '../icon/icons';

export type FloatingActionTone = 'default' | 'primary' | 'danger';

export interface FloatingActionItem {
  id: string;
  label: string;
  icon?: AppIconName;
  tone?: FloatingActionTone;
  disabled?: boolean;
  tooltip?: string;
}
