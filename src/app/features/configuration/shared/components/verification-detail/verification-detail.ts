import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { Button } from '../../../../../shared/ui/button/button';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import { CoordinationSummary } from '../coordination-summary/coordination-summary';
import { TotalCoordination } from '../total-coordination/total-coordination';
import { VerificationLinkageType } from '../verification-linkage-type/verification-linkage-type';

@Component({
  selector: 'app-verification-detail',
  imports: [
    Button,
    CoordinationSummary,
    TotalCoordination,
    VerificationLinkageType,
  ],
  templateUrl: './verification-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificationDetail {
  readonly coordination = input.required<CoordinationItem>();
  readonly showSelectionBudget = input(false);
  readonly back = output<void>();
}
