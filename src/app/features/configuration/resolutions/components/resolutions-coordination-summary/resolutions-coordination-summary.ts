import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';

@Component({
  selector: 'app-resolutions-coordination-summary',
  imports: [],
  templateUrl: './resolutions-coordination-summary.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsCoordinationSummary {

  coordinations = input.required<CoordinationItem[]>();

  readonly firstCoordination = computed(
    () => this.coordinations()[0] ?? null,
  );

  readonly facultyNames = computed(() =>
    this.coordinations()
      .map((item) => item.unidadArea?.trim())
      .filter((name): name is string => !!name)
      .filter((name, index, names) => names.indexOf(name) === index)
      .join(', '),
  );
}
