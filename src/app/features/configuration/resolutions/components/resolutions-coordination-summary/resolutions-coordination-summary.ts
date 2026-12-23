import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';

@Component({
  selector: 'app-resolutions-coordination-summary',
  imports: [],
  templateUrl: './resolutions-coordination-summary.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsCoordinationSummary {

  coordination = input.required<CoordinationItem>();
}
