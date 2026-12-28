import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

import {
  ActivityTypeNode,
} from '../../../../configuration/professor-preload/model/professor-activities.model';

import {
  ProfessorLoadDetailItem,
} from '../../../../configuration/professor-preload/model/professor-load-detail.model';

import {
  ProfessorProjectItem,
} from '../../../../configuration/professor-preload/model/professor-project.model';

interface ActivityConsultationRow {
  id: string;
  actividad: string;
  unidad: string;
  programa: string;
  materia: string;
  grupo: string;
  proyecto: string;
  descripcion: string;
  horas: string;
}

interface ActivityConsultationColumn {
  key: Exclude<keyof ActivityConsultationRow, 'id'>;
  label: string;
}

@Component({
  selector: 'app-activity-consultation',
  templateUrl: './activity-consultation.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityConsultation {

  readonly activity = input<ActivityTypeNode | null>(null);

  readonly savedDetails = input<ProfessorLoadDetailItem[]>([]);

  readonly projects = input<ProfessorProjectItem[]>([]);

  readonly projectsByDetail = input<Record<number, number>>({});

  readonly rows = computed<ActivityConsultationRow[]>(() => {

    const activity = this.activity();

    const activityIds = activity
      ? this.collectActivityIds(activity)
      : null;

    const projectsById = new Map(
      this.projects().map(project => [project.id, project]),
    );

    const rows: ActivityConsultationRow[] = [];

    for (const detail of this.savedDetails()) {

      for (const [index, item] of (detail.detalles ?? []).entries()) {

        const activityId = item.tipoActividad?.id;

        if (
          activityIds &&
          (activityId == null || !activityIds.has(activityId))
        ) {
          continue;
        }

        const projectId =
          this.projectsByDetail()[detail.idDetalleCargaDocente];

        const project =
          projectId != null
            ? projectsById.get(projectId)
            : undefined;

        rows.push({
          id: `${detail.idDetalleCargaDocente}-${index}`,

          actividad:
            item.tipoActividad?.nombre ?? 'Actividad',

          unidad:
            item.unidadRegional?.nombre ?? '',

          programa:
            item.programa?.nombre ?? '',

          materia:
            item.materiaBanco?.nombre ??
            item.materia?.nombre ??
            '',

          grupo:
            item.grupo?.nombre ?? '',

          proyecto:
            project?.proyecto?.nombre ?? '',

          descripcion:
            item.descripcion ?? '',

          horas:
            item.horas ?? '',
        });
      }
    }

    return rows;
  });

  readonly columns = computed<ActivityConsultationColumn[]>(() => {

    const rows = this.rows();

    const columns: ActivityConsultationColumn[] = [
      { key: 'actividad', label: 'Actividad' },
      { key: 'unidad', label: 'Unidad' },
      { key: 'programa', label: 'Programa' },
      { key: 'materia', label: 'Materia' },
      { key: 'grupo', label: 'Grupo' },
      { key: 'proyecto', label: 'Proyecto' },
      { key: 'descripcion', label: 'Descripción' },
      { key: 'horas', label: 'Horas' },
    ];

    return columns.filter(column =>
      column.key === 'actividad' ||
      column.key === 'horas' ||
      rows.some(row => row[column.key].trim() !== '')
    );
  });

  private collectActivityIds(
    node: ActivityTypeNode,
    ids = new Set<number>(),
  ): Set<number> {

    ids.add(node.id);

    for (const child of node.hijos ?? []) {
      this.collectActivityIds(child, ids);
    }

    return ids;
  }
}