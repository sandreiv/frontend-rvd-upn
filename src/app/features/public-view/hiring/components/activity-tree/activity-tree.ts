import {
  ChangeDetectionStrategy,
  Component,
  input,
} from '@angular/core';

import { NgTemplateOutlet } from '@angular/common';

import {
  ActivityTypeNode,
  activityCollapsesToParentCard,
} from '../../../../configuration/professor-preload/model/professor-activities.model';

import {
  ProfessorLoadDetailItem,
} from '../../../../configuration/professor-preload/model/professor-load-detail.model';

import {
  ProfessorProjectItem,
} from '../../../../configuration/professor-preload/model/professor-project.model';

import {
  activityAssignedHoursLabel,
  activityHoursRangeLabel,
} from '../../../../configuration/professor-preload/model/hours-limit.model';

import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';

import { Icon } from '../../../../../shared/ui/icon/icon';

import { Badge } from '../../../../../shared/ui/badge/badge';

import { ActivityConsultation } from '../activity-consultation/activity-consultation';

@Component({
  selector: 'app-public-activity-tree',

  imports: [
    PublicActivityTree,
    NgTemplateOutlet,
    CollapsibleSection,
    Icon,
    Badge,
    ActivityConsultation,
  ],

  templateUrl: './activity-tree.html',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicActivityTree {

  readonly nodes = input<ActivityTypeNode[]>([]);

  readonly activityTree = input<ActivityTypeNode[]>([]);

  readonly savedDetails = input<ProfessorLoadDetailItem[]>([]);

  readonly projects = input<ProfessorProjectItem[]>([]);

  readonly projectsByDetail = input<Record<number, number>>({});

  readonly depth = input(0);

  showAsSection(node: ActivityTypeNode): boolean {

    return (
      (node.hijos?.length ?? 0) > 0 &&
      !activityCollapsesToParentCard(node)
    );
  }

  hoursRange(node: ActivityTypeNode): string | null {

    return activityHoursRangeLabel(
      node,
      this.activityTree(),
    );
  }

  assignedHours(node: ActivityTypeNode): string {

    return activityAssignedHoursLabel(
      node,
      this.savedDetails(),
    );
  }

  ownDetails(
    activityId: number,
  ): ProfessorLoadDetailItem[] {

    return this.savedDetails()
      .map(detail => ({
        ...detail,

        detalles: (detail.detalles ?? []).filter(
          item => item.tipoActividad?.id === activityId,
        ),
      }))
      .filter(detail => detail.detalles.length > 0);
  }
}