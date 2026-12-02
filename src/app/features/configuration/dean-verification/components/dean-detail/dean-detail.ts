import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { Button } from '../../../../../shared/ui/button/button';
import { COORDINATION_VIEW_API } from '../../../shared/coordination-view.api';
import { CoordinationSummary } from '../../../shared/components/coordination-summary/coordination-summary';
import { TotalCoordination } from '../../../shared/components/total-coordination/total-coordination';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import { DeanVerificationService } from '../../data/dean-verification.service';
import { DeanLinkageType } from '../dean-linkage-type/dean-linkage-type';

@Component({
  selector: 'app-dean-detail',
  imports: [Button, CoordinationSummary, TotalCoordination, DeanLinkageType],
  templateUrl: './dean-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: COORDINATION_VIEW_API, useExisting: DeanVerificationService },
  ],
})
export class DeanDetail {
  coordination = input.required<CoordinationItem>();

  back = output<void>();
}
