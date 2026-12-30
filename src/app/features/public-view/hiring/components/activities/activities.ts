import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';

import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';

import { Icon } from '../../../../../shared/ui/icon/icon';

import { Badge } from '../../../../../shared/ui/badge/badge';

import { PublicActivityTree } from '../activity-tree/activity-tree';

import { ActivityConsultation } from '../activity-consultation/activity-consultation';

import { PublicActivitiesResponse } from '../../model/hiring.model';

import {
  ActivityTypeNode,
  activityRootIds,
  visibleActivityTree,
} from '../../../../configuration/professor-preload/model/professor-activities.model';

import {
  sumAssignedHours,
} from '../../../../configuration/professor-preload/model/professor-load-detail.model';

@Component({
  selector: 'app-public-activities',

  imports: [
    CollapsibleSection,
    Icon,
    Badge,
    PublicActivityTree,
    ActivityConsultation,
  ],

  templateUrl: './activities.html',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Activities {

  readonly activities =
    input<PublicActivitiesResponse | null>(null);

  readonly loading = input(false);

  readonly error = input(false);

  readonly expanded = input(false);

  readonly expandedChange = output<boolean>();

  readonly savedDetails = computed(
    () => this.activities()?.detalles ?? [],
  );

  readonly projects = computed(
    () => this.activities()?.proyectos ?? [],
  );

  readonly projectsByDetail = computed(
    () => this.activities()?.proyectosPorDetalle ?? {},
  );

  readonly activityTree = computed(() =>
    visibleActivityTree(
      this.activities()?.tiposActividades,
      this.activities()?.restricciones,
    ),
  );

  readonly assignedActivityIds = computed(() => {

    const ids = new Set<number>();

    for (const detail of this.savedDetails()) {

      for (const item of detail.detalles ?? []) {

        const id = item.tipoActividad?.id;

        if (id != null) {
          ids.add(id);
        }
      }
    }

    return [...ids];
  });

  readonly assignedActivities = computed(() => {

    const tree = this.activityTree();

    const rootIds = new Set(
      activityRootIds(
        tree,
        this.assignedActivityIds(),
      ),
    );

    return tree.filter(
      node => rootIds.has(node.id),
    );
  });

  readonly otherDetails = computed(() => {

    const ids = this.collectActivityIds(
      this.assignedActivities(),
    );

    return this.savedDetails()
      .map(detail => ({
        ...detail,

        detalles: (detail.detalles ?? []).filter(item => {

          const id = item.tipoActividad?.id;

          return id == null || !ids.has(id);
        }),
      }))
      .filter(detail => detail.detalles.length > 0);
  });

  readonly totalHours = computed(
    () => sumAssignedHours(this.savedDetails()),
  );

  readonly hoursRange = computed(() => {

    const min = this.activities()?.minimoHoras?.trim();
    const max = this.activities()?.maximoHoras?.trim();

    if (min && max) {
      return min === max ? `${max} h` : `${min} - ${max} h`;
    }

    if (max) {
      return `Hasta ${max} h`;
    }

    if (min) {
      return `Desde ${min} h`;
    }

    return null;
  });

  readonly hoursPeriod = computed(() => {

    switch (this.activities()?.tipoHoras?.trim().toUpperCase()) {

      case 'SEMANAL':
        return 'semanales';

      case 'MENSUAL':
        return 'mensuales';

      case 'SEMESTRAL':
        return 'semestrales';

      default:
        return '';
    }
  });

  onExpandedChange(expanded: boolean): void {
    this.expandedChange.emit(expanded);
  }

  private collectActivityIds(
    nodes: ActivityTypeNode[],
    ids = new Set<number>(),
  ): Set<number> {

    for (const node of nodes) {

      ids.add(node.id);

      this.collectActivityIds(
        node.hijos ?? [],
        ids,
      );
    }

    return ids;
  }
}
