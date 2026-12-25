import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { Button } from '../../../../../shared/ui/button/button';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import { ResolutionsCoordinationSummary } from '../resolutions-coordination-summary/resolutions-coordination-summary';
import { ResolutionsLinkageType } from '../resolutions-linkage-type/resolutions-linkage-type';

@Component({
  selector: 'app-resolutions-detail',
  imports: [Button, ResolutionsCoordinationSummary, ResolutionsLinkageType],
  templateUrl: './resolutions-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsDetail {
  coordinations = input.required<CoordinationItem[]>();

  back = output<void>();
}
