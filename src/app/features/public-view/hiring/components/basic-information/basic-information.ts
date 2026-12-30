import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';

import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { PublicBasicInformation } from '../../model/hiring.model';

const EMPTY_VALUE_PLACEHOLDER = '—';

@Component({
  selector: 'app-public-basic-information',
  imports: [CollapsibleSection, Icon],
  templateUrl: './basic-information.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BasicInformation {
  readonly information = input.required<PublicBasicInformation>();
  readonly expanded = signal(true);

  onExpandedChange(expanded: boolean): void {
    this.expanded.set(expanded);
  }

  value(value: string | number | null | undefined): string {
    if (value === null || value === undefined || String(value).trim() === '') {
      return EMPTY_VALUE_PLACEHOLDER;
    }

    return String(value);
  }

  formatDate(value: string | null): string {
    if (!value) {
      return EMPTY_VALUE_PLACEHOLDER;
    }

    const parts = value.split('-');

    if (parts.length !== 3) {
      return value;
    }

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
}