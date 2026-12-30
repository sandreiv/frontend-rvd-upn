import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom, forkJoin, tap } from 'rxjs';
import { Modal } from '../../../../../shared/ui/modal/modal';
import { Button } from '../../../../../shared/ui/button/button';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Option, Select } from '../../../../../shared/components/form/select/select';
import { forNext } from '../../../../../core/utils/for-next.function';
import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';
import { CoordinationService } from '../../data/coordination.service';
import {
  LinkageTypeItem,
  linkageHoursLimit,
  linkageHoursMin,
  linkageHoursPeriod,
  linkageHoursMinimum,
} from '../../model/linkage-type.model';
import {
  LoadNextState,
  ProfessorLoadItem,
  ProfessorLoadState,
  isRegisteredLoadState,
  professorLoadDisplayName,
} from '../../model/professor-load.model';
import {
  ActivityRestrictionItem,
  ActivityTypeNode,
  activityRootIds,
  visibleActivityTree,
} from '../../model/professor-activities.model';
import {
  ProfessorLoadDetailItem,
  assignedHoursByCoordination,
  sumAssignedHours,
} from '../../model/professor-load-detail.model';
import {
  ProfessorProjectItem,
  projectActivityIds,
} from '../../model/professor-project.model';
import { canLeaveRegisteredWithoutActivityHours } from '../../model/professor-form.config';
import { ActivityTree } from './components/activity-tree/activity-tree';
import { ToastService } from '../../../../../core/service/toastService';
import {
  VarianteBotonTransicionEstado,
  ordenarEstadosRechazoPrimero,
  varianteBotonEstado,
} from '../../../../../shared/models/acciones-estado-carga.model';
import { findHoursMinimumViolation, hoursMinimumLimitMessage } from '../../model/hours-limit.model';

interface ActivityCatalog {
  activities: ActivityTypeNode[];
  restrictions: ActivityRestrictionItem[];
}

const EMPTY_CATALOG: ActivityCatalog = {
  activities: [],
  restrictions: [],
};

const EMPTY_DETAILS: ProfessorLoadDetailItem[] = [];
const EMPTY_PROJECTS: ProfessorProjectItem[] = [];

@Component({
  selector: 'app-professor-activities-modal',
  imports: [Modal, Button, Icon, Select, ActivityTree],
  templateUrl: './professor-activities-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfessorActivitiesModal {
  private readonly coordinationService = inject(CoordinationService);
  private readonly toastService = inject(ToastService);

  readonly isOpen = input(false);
  readonly professor = input<ProfessorLoadItem | null>(null);
  readonly linkageType = input<LinkageTypeItem | null>(null);
  readonly linkageLabel = input('');
  readonly coordinationLabel = input('');
  readonly periodLabel = input('');
  readonly idCoordinacion = input<number | null>(null);
  readonly idUnidadRegional = input<number | null>(null);
  readonly idPeriodoUniversidad = input<number | null>(null);
  readonly idConvocatoria = input<number | null>(null);
  readonly close = output<void>();
  readonly loadStateChanged = output<void>();

  private readonly manualActivityIds = signal<number[]>([]);
  private readonly removedActivityIds = signal<number[]>([]);
  private readonly resolvedDetailId = signal<number | null>(null);
  private readonly resolvedProjectId = signal<number | null>(null);
  private readonly selectorKey = signal(0);
  private readonly appliedState = signal<ProfessorLoadState | null>(null);
  readonly approvingStateId = signal<number | null>(null);

  constructor() {
    effect(() => {
      if (!this.isOpen()) {
        this.manualActivityIds.set([]);
        this.removedActivityIds.set([]);
        this.resolvedDetailId.set(null);
        this.resolvedProjectId.set(null);
        this.appliedState.set(null);
        this.approvingStateId.set(null);
        this.selectorKey.update((key) => key + 1);
      }
    });
  }

  readonly activitiesResource = rxResource({
    params: () => {
      if (!this.isOpen()) {
        return undefined;
      }

      const idTipoVinculacion = this.linkageType()?.id;
      if (idTipoVinculacion == null) {
        return undefined;
      }

      return { idTipoVinculacion };
    },
    stream: ({ params }) =>
      forkJoin({
        activities: this.coordinationService.listActivityTypes(params.idTipoVinculacion),
        restrictions: this.coordinationService.listActivityRestrictions(params.idTipoVinculacion),
      }),
    defaultValue: EMPTY_CATALOG,
  });

  readonly detailResource = rxResource({
    params: () => {
      if (!this.isOpen()) {
        return undefined;
      }

      const idCargaDocente = this.professor()?.idCargaDocente;
      if (idCargaDocente == null) {
        return undefined;
      }

      return { idCargaDocente };
    },
    stream: ({ params }) =>
      this.coordinationService.listDetailProfessorLoad(params.idCargaDocente).pipe(
        tap(() => this.resolvedDetailId.set(params.idCargaDocente)),
      ),
    defaultValue: EMPTY_DETAILS,
  });

  readonly projectResource = rxResource({
    params: () => {
      if (!this.isOpen()) {
        return undefined;
      }

      const idCargaDocente = this.professor()?.idCargaDocente;
      if (idCargaDocente == null) {
        return undefined;
      }

      return { idCargaDocente };
    },
    stream: ({ params }) =>
      this.coordinationService.listProfessorProjects(params.idCargaDocente).pipe(
        tap(() => this.resolvedProjectId.set(params.idCargaDocente)),
      ),
    defaultValue: EMPTY_PROJECTS,
  });

  readonly professorDisplayName = computed(() => {
    const professor = this.professor();
    return professor ? professorLoadDisplayName(professor) : 'NN';
  });

  readonly linkageText = computed(() => this.linkageLabel().trim() || '-');

  readonly coordinationText = computed(() => this.coordinationLabel().trim() || '-');

  readonly isLoadingActivities = computed(
    () =>
      this.activitiesResource.isLoading() ||
      this.isLoadingInitialDetails() ||
      this.isLoadingInitialProjects(),
  );

  readonly activitiesError = computed(() => this.activitiesResource.error());

  readonly visibleActivities = computed(() => {
    const catalog = this.activitiesResource.hasValue()
      ? this.activitiesResource.value()
      : EMPTY_CATALOG;
    return visibleActivityTree(catalog.activities, catalog.restrictions);
  });

  readonly savedDetails = computed(() =>
    this.detailResource.hasValue() ? this.detailResource.value() : EMPTY_DETAILS,
  );

  readonly professorProjects = computed(() =>
    this.projectResource.hasValue() ? this.projectResource.value() : EMPTY_PROJECTS,
  );

  readonly addedActivityIds = computed(() => this.visibleActivityIds());

  readonly activityOptions = computed((): Option[] => {
    const added = new Set(this.addedActivityIds());
    const options: Option[] = [];

    forNext(this.visibleActivities(), (activity) => {
      if (added.has(activity.id)) {
        return;
      }

      options.push({
        value: String(activity.id),
        label: activity.nombre?.trim() || 'Actividad',
      });
    });

    return options;
  });

  readonly addedActivities = computed(() => {
    const byId = new Map(this.visibleActivities().map((activity) => [activity.id, activity]));
    const added: ActivityTypeNode[] = [];

    forNext(this.addedActivityIds(), (id) => {
      const activity = byId.get(id);
      if (activity) {
        added.push(activity);
      }
    });

    return added;
  });

  readonly rootsWithSavedDetails = computed(
    () => new Set(activityRootIds(this.visibleActivities(), this.savedLeafIds())),
  );

  readonly selectorVersion = computed(() => this.selectorKey());

  readonly activityPlaceholder = computed(() =>
    this.activityOptions().length
      ? 'Seleccione el tipo de actividad'
      : 'Todas las actividades fueron agregadas',
  );

  readonly hoursMin = computed(() => linkageHoursMin(this.linkageType()));

  readonly hoursLimit = computed(() => linkageHoursLimit(this.linkageType()));
  readonly hoursMinimum = computed(() => linkageHoursMinimum(this.linkageType()));

  readonly hasHoursRange = computed(() => {
    const min = this.hoursMin();
    const max = this.hoursLimit();
    return min != null && max != null && min < max;
  });

  readonly hoursPeriodLabel = computed(() => linkageHoursPeriod(this.linkageType()));

  readonly totalAssignedHours = computed(() => sumAssignedHours(this.savedDetails()));

  readonly coordinationHoursBreakdown = computed(() => {
    const items = assignedHoursByCoordination(
      this.savedDetails(),
      this.idCoordinacion(),
      this.coordinationText(),
    );

    return items.map((item) => {
      const formattedName = formatSentenceValue(item.nombre) || item.nombre;
      return {
        key: item.key,
        label: item.isCurrent
          ? `Tu coordinación (${formattedName})`
          : formattedName,
        hours: item.hours,
        isCurrent: item.isCurrent,
      };
    });
  });

  readonly currentState = computed(
    () => this.appliedState() ?? this.professor()?.estadoCarga ?? null,
  );

  readonly isReadOnly = computed(() => !isRegisteredLoadState(this.currentState()));

  readonly isPrimaryCoordination = computed(() => {
    const profCoord = this.professor()?.idCoordinacion;
    const currentCoord = this.idCoordinacion();
    return (
      profCoord != null &&
      currentCoord != null &&
      Number(profCoord) === Number(currentCoord)
    );
  });

  readonly hideAdd = computed(() => {
    if (this.isReadOnly()) {
      return true;
    }

    const limit = this.hoursLimit();
    if (limit == null || this.isLoadingAssignedHours()) {
      return false;
    }

    return this.totalAssignedHours() >= limit;
  });

  readonly belowMinHours = computed(() => {
    if (!this.hasHoursRange() || this.isLoadingAssignedHours() || this.isReadOnly()) {
      return false;
    }

    return this.totalAssignedHours() < this.hoursMin()!;
  });

  readonly hoursAreComplete = computed(() => {
    const max = this.hoursLimit();
    if (max == null || this.isLoadingAssignedHours()) {
      return false;
    }

    const total = this.totalAssignedHours();
    const min = this.hoursMin();
    if (min != null && min < max) {
      return total >= min && total <= max;
    }

    return total === max;
  });

  readonly canChangeStateWithoutHours = computed(() =>
    canLeaveRegisteredWithoutActivityHours(
      this.professor()?.onceMeses,
      this.linkageType()?.formaPago,
      this.periodLabel(),
    ),
  );

  readonly canOfferNextStates = computed(
    () => this.canChangeStateWithoutHours() || this.hoursAreComplete(),
  );

  readonly nextStatesResource = rxResource({
    params: () => {
      if (
        !this.isOpen() ||
        !this.isPrimaryCoordination() ||
        !this.canOfferNextStates()
      ) {
        return undefined;
      }

      const idEstado = this.currentState()?.id;
      if (idEstado == null) {
        return undefined;
      }

      return { idEstado };
    },
    stream: ({ params }) => this.coordinationService.listNextLoadStates(params.idEstado),
    defaultValue: [] as LoadNextState[],
  });

  readonly nextStates = computed(() => {
    if (
      !this.isPrimaryCoordination() ||
      !this.canOfferNextStates() ||
      this.nextStatesResource.isLoading()
    ) {
      return [] as ProfessorLoadState[];
    }

    if (!this.nextStatesResource.hasValue()) {
      return [] as ProfessorLoadState[];
    }

    return ordenarEstadosRechazoPrimero(
      this.nextStatesResource.value(),
      this.currentState()?.orden,
    );
  });

  varianteBotonEstado(estado: ProfessorLoadState): VarianteBotonTransicionEstado {
    return varianteBotonEstado(this.currentState()?.orden, estado.orden);
  }

  readonly isLoadingAssignedHours = computed(() => this.isLoadingInitialDetails());

  readonly exceedsHoursLimit = computed(() => {
    const limit = this.hoursLimit();
    if (limit == null || this.isLoadingAssignedHours()) {
      return false;
    }

    return this.totalAssignedHours() > limit;
  });

  onActivitySelected(value: string): void {
    if (this.hideAdd()) {
      return;
    }

    const id = Number(value);
    if (!Number.isInteger(id) || this.addedActivityIds().includes(id)) {
      return;
    }

    const available = this.visibleActivities().some((activity) => activity.id === id);
    if (!available) {
      return;
    }

    this.removedActivityIds.update((ids) => ids.filter((item) => item !== id));
    this.manualActivityIds.update((ids) => (ids.includes(id) ? ids : [...ids, id]));
    this.selectorKey.update((key) => key + 1);
  }

  removeActivity(id: number): void {
    if (this.isReadOnly()) {
      return;
    }

    this.manualActivityIds.update((ids) => ids.filter((item) => item !== id));
    this.removedActivityIds.update((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  hasSavedDetails(activityId: number): boolean {
    return this.rootsWithSavedDetails().has(activityId);
  }

  reloadSavedDetails(): void {
    if (this.professor()?.idCargaDocente == null) {
      return;
    }

    this.detailResource.reload();
  }

  approveLoad(destino: ProfessorLoadState): void {
    if (!this.isPrimaryCoordination()) {
      return;
    }

    const idCargaDocente = this.professor()?.idCargaDocente;
    const idEstado = this.currentState()?.id;
    const idEstadoDestino = destino.id;
    if (
      idCargaDocente == null ||
      idEstado == null ||
      idEstadoDestino == null ||
      this.approvingStateId() != null
    ) {
      return;
    }

    if (this.blockedByMinimumHours() || this.exceedsHoursLimit()) {
      return;
    }

    this.approvingStateId.set(idEstadoDestino);
    firstValueFrom(
      this.coordinationService.changeProfessorLoadState({
        idCargaDocente,
        idEstado,
        idEstadoDestino,
      }),
    )
      .then(() => {
        this.appliedState.set(destino);
        this.loadStateChanged.emit();
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => this.approvingStateId.set(null));
  }

  private isLoadingInitialDetails(): boolean {
    const idCargaDocente = this.professor()?.idCargaDocente;
    if (idCargaDocente == null) {
      return false;
    }

    return this.resolvedDetailId() !== idCargaDocente && this.detailResource.isLoading();
  }

  private isLoadingInitialProjects(): boolean {
    const idCargaDocente = this.professor()?.idCargaDocente;
    if (idCargaDocente == null) {
      return false;
    }

    return this.resolvedProjectId() !== idCargaDocente && this.projectResource.isLoading();
  }

  private visibleActivityIds(): number[] {
    const removed = new Set(this.removedActivityIds());
    const ids: number[] = [];

    forNext(activityRootIds(this.visibleActivities(), this.savedLeafIds()), (id) => {
      if (!removed.has(id)) {
        ids.push(id);
      }
    });

    forNext(this.manualActivityIds(), (id) => {
      if (!removed.has(id) && !ids.includes(id)) {
        ids.push(id);
      }
    });

    return ids;
  }

  private savedLeafIds(): number[] {
    const ids: number[] = [];

    forNext(this.savedDetails(), (detail) => {
      forNext(detail.detalles, (item) => {
        const id = item.tipoActividad?.id;
        if (id != null && !ids.includes(id)) {
          ids.push(id);
        }
      });
    });

    forNext(projectActivityIds(this.professorProjects()), (id) => {
      if (!ids.includes(id)) {
        ids.push(id);
      }
    });

    return ids;
  }

  private blockedByMinimumHours(): boolean {
    const violation = findHoursMinimumViolation({
      tree: this.visibleActivities(),
      linkageMinimum: this.hoursMinimum(),
      saved: this.savedDetails(),
    });

    if (!violation) {
      return false;
    }

    this.toastService.show(hoursMinimumLimitMessage(violation), 'error', 'Mínimo de horas');
    return true;
  }
}
