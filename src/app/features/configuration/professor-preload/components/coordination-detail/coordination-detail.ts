import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { Button } from '../../../../../shared/ui/button/button';
import { COORDINATION_VIEW_API } from '../../../shared/coordination-view.api';
import { CoordinationService } from '../../data/coordination.service';
import { CoordinationItem } from '../../model/coordination.model';
import { CoordinationSummary } from '../../../shared/components/coordination-summary/coordination-summary';
import { LinkageType } from '../linkage-type/linkage-type';
import { TotalCoordination } from '../../../shared/components/total-coordination/total-coordination';

@Component({
  selector: 'app-coordination-detail',
  imports: [Button, LinkageType, CoordinationSummary, TotalCoordination],
  templateUrl: './coordination-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: COORDINATION_VIEW_API, useExisting: CoordinationService },
  ],
})
export class CoordinationDetail {
  coordination = input.required<CoordinationItem>();

  back = output<void>();
}
