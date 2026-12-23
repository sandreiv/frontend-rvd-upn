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
import { firstValueFrom } from 'rxjs';
import { forNext } from '../../../../../core/utils/for-next.function';
import { Checkbox } from '../../../../../shared/components/form/input/checkbox';
import { FloatingActionBar } from '../../../../../shared/ui/floating-action-bar/floating-action-bar';
import {
  FloatingActionItem,
  FloatingActionTone,
} from '../../../../../shared/ui/floating-action-bar/floating-action-bar.types';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { TabBar } from '../../../../../shared/ui/tab-bar/tab-bar';
import {
  TabBarId,
  TabBarItem,
} from '../../../../../shared/ui/tab-bar/tab-bar.types';
import { DeanVerificationService } from '../../../dean-verification/data/dean-verification.service';
import { ProfessorSummaryModal } from '../../../dean-verification/components/professor-summary-modal/professor-summary-modal';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import {
  LinkageTypeWithProfessorsItem,
  linkageTypeLabel,
} from '../../../professor-preload/model/linkage-type.model';
import { isOnceMesesProfessor } from '../../../professor-preload/model/professor-form.config';
import {
  BulkChangeProfessorLoadStateItem,
  ProfessorLoadItem,
  ProfessorLoadState,
  professorLoadDisplayName,
  professorLoadStatus,
} from '../../../professor-preload/model/professor-load.model';
import {
  VERIFICATION_API,
  VerificationApi,
} from '../../verification-api.token';
import {
  EMPTY_PLACEHOLDER,
  ProfessorActivityBlockBadge,
  ProfessorCardHoursInfo,
  VerificationStatusBadge,
  buildVerificationBadge,
  hasProfessorActivities,
  intersectNextStates,
  mapActivityBlockBadges,
  professorCategorySubtitle,
  resolveProfessorContractLabel,
  resolveProfessorCurrentStateId,
  resolveProfessorDateRangeLabel,
  resolveProfessorHoursInfo,
} from './verification-card.model';

const DEFAULT_FALLBACK_STATE_LABEL = 'Cambiar estado';
const DEFAULT_FLOATING_ACTION_TONE: FloatingActionTone = 'primary';
const TOAST_BULK_SUCCESS_TITLE = 'Estado actualizado';
const TOAST_BULK_ERROR_TITLE = 'No se pudo completar el cambio masivo';
const TOAST_BULK_ERROR_FALLBACK =
  'Ocurrió un error al actualizar las cargas docentes seleccionadas.';

@Component({
  selector: 'app-verification-linkage-type',
  imports: [
    TabBar,
    Checkbox,
    FloatingActionBar,
    Icon,
    NewModal,
    ProfessorSummaryModal,
  ],
  templateUrl: './verification-linkage-type.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificationLinkageType {
  private readonly verificationApi: VerificationApi = inject(VERIFICATION_API, { optional: true }) ?? inject(DeanVerificationService);

  readonly coordination = input.required<CoordinationItem>();
  readonly loadsChanged = output<void>();

  readonly selectedLinkageTypeId = signal<TabBarId | null>(null);
  readonly searchTerm = signal('');
  readonly selectedLoadIds = signal<Set<number>>(new Set());
  readonly bulkComment = signal('');
  readonly pendingBulkState = signal<ProfessorLoadState | null>(null);
  readonly isSubmittingBulk = signal(false);

  readonly isSummaryModalOpen = signal(false);
  readonly summaryProfessor = signal<ProfessorLoadItem | null>(null);

  readonly linkageBundleResource = rxResource({
    params: () => {
      const coordination = this.coordination();
      if (coordination.idConvocatoria == null) {
        return undefined;
      }

      return {
        idConvocatoria: coordination.idConvocatoria,
        idCoordinacion: coordination.id,
      };
    },
    stream: ({ params }) =>
      this.verificationApi.listLinkageTypesWithProfessors(
        params.idConvocatoria,
        params.idCoordinacion,
      ),
    defaultValue: [] as LinkageTypeWithProfessorsItem[],
  });

  readonly linkageTypes = computed<LinkageTypeWithProfessorsItem[]>(() =>
    this.linkageBundleResource.hasValue()
      ? this.linkageBundleResource.value()
      : [],
  );

  readonly isLoadingLinkageTypes = computed(() =>
    this.linkageBundleResource.isLoading(),
  );

  readonly isLoadingProfessors = computed(() =>
    this.linkageBundleResource.isLoading(),
  );

  readonly professorsByLinkageType = computed(() =>
    this.buildProfessorsMap(this.linkageTypes(), this.coordination().id),
  );

  readonly selectedLinkageType = computed<LinkageTypeWithProfessorsItem | null>(
    () => {
      const selectedId = this.selectedLinkageTypeId();
      if (selectedId == null) {
        return null;
      }

      return (
        this.linkageTypes().find((item) => item.id === selectedId) ?? null
      );
    },
  );

  readonly selectedLinkageTypeLabel = computed(() => {
    const linkageType = this.selectedLinkageType();
    return linkageType ? linkageTypeLabel(linkageType) : EMPTY_PLACEHOLDER;
  });

  readonly summaryLinkageTypeLabel = computed(() => {
    const idTipo = this.summaryProfessor()?.idTipoVinculacionConvocatoria;
    const linkageType =
      idTipo == null
        ? null
        : (this.linkageTypes().find(
            (item) => item.idTipoVinculacionConvocatoria === idTipo,
          ) ?? null);

    return linkageType
      ? linkageTypeLabel(linkageType)
      : this.selectedLinkageTypeLabel();
  });

  readonly currentProfessors = computed<ProfessorLoadItem[]>(() => {
    const selectedId = this.selectedLinkageTypeId();
    if (selectedId == null) {
      return [];
    }

    return this.professorsByLinkageType()[Number(selectedId)] ?? [];
  });

  readonly filteredProfessors = computed<ProfessorLoadItem[]>(() => {
    const professors = this.currentProfessors();
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return professors;
    }

    return professors.filter((professor) => {
      const name = professorLoadDisplayName(professor).toLowerCase();
      const category = (professorCategorySubtitle(professor) ?? '').toLowerCase();
      const status = (professorLoadStatus(professor.estadoCarga)?.label ?? '').toLowerCase();
      const comment = (professor.ultimoComentario ?? '').toLowerCase();

      return (
        name.includes(query) ||
        category.includes(query) ||
        status.includes(query) ||
        comment.includes(query)
      );
    });
  });

  readonly selectableVisibleProfessors = computed<ProfessorLoadItem[]>(() =>
    this.filteredProfessors().filter((professor) =>
      this.isProfessorSelectable(professor),
    ),
  );

  readonly selectedProfessors = computed<ProfessorLoadItem[]>(() => {
    const selectedIds = this.selectedLoadIds();
    if (!selectedIds.size) {
      return [];
    }

    return this.currentProfessors().filter(
      (professor) =>
        professor.idCargaDocente != null &&
        selectedIds.has(professor.idCargaDocente),
    );
  });

  readonly selectedCount = computed(() => this.selectedProfessors().length);

  readonly areAllVisibleSelectableSelected = computed(() => {
    const selectable = this.selectableVisibleProfessors();
    if (!selectable.length) {
      return false;
    }

    const selected = this.selectedLoadIds();
    return selectable.every(
      (professor) =>
        professor.idCargaDocente != null &&
        selected.has(professor.idCargaDocente),
    );
  });

  readonly commonNextStates = computed<ProfessorLoadState[]>(() =>
    intersectNextStates(this.selectedProfessors()),
  );

  readonly floatingActions = computed<FloatingActionItem[]>(() =>
    this.commonNextStates()
      .filter(
        (state): state is ProfessorLoadState & { id: number } =>
          state.id != null,
      )
      .map((state) => ({
        id: String(state.id),
        label: this.isSubmittingBulk()
          ? 'Procesando...'
          : state.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL,
        tone: DEFAULT_FLOATING_ACTION_TONE,
        disabled: this.isSubmittingBulk(),
      })),
  );

  readonly supportsBulkActions = computed(
    () => typeof this.verificationApi.changeProfessorLoadStateBulk === 'function',
  );

  readonly confirmModalTitle = computed(() => {
    const destino = this.pendingBulkState();
    const label = destino?.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL;
    return `Confirmar: ${label}`;
  });

  readonly confirmModalMessage = computed(() => {
    const count = this.selectedCount();
    const destino =
      this.pendingBulkState()?.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL;
    const noun = count === 1 ? 'docente' : 'docentes';
    const hasComment = this.bulkComment().trim().length > 0;
    const commentNote = hasComment
      ? ' Se adjuntará el comentario escrito al historial de cada carga.'
      : '';

    return `¿Deseas cambiar el estado de ${count} ${noun} a "${destino}"?${commentNote}`;
  });

  readonly linkageTypeTabs = computed<TabBarItem[]>(() => {
    const professorsByType = this.professorsByLinkageType();

    return this.linkageTypes().map((item) => {
      const professors = professorsByType[item.id] ?? [];
      return {
        id: item.id,
        label: linkageTypeLabel(item),
        badge: String(professors.length),
      };
    });
  });

  readonly hasAnyLinkageType = computed(
    () => this.linkageTypeTabs().length > 0,
  );

  constructor() {
    effect(() => {
      const tabs = this.linkageTypeTabs();
      const currentId = this.selectedLinkageTypeId();

      if (!tabs.length) {
        this.selectedLinkageTypeId.set(null);
        return;
      }

      const hasCurrent = tabs.some((tab) => tab.id === currentId);
      if (!hasCurrent) {
        this.selectedLinkageTypeId.set(tabs[0].id);
      }
    });

    effect(() => {
      const validIds = new Set<number>(
        this.currentProfessors()
          .filter((professor) => this.isProfessorSelectable(professor))
          .map((professor) => professor.idCargaDocente)
          .filter((id): id is number => id != null),
      );

      this.selectedLoadIds.update((current) => {
        if (!current.size) {
          return current;
        }

        let changed = false;
        const next = new Set<number>();
        current.forEach((id) => {
          if (validIds.has(id)) {
            next.add(id);
          } else {
            changed = true;
          }
        });

        return changed ? next : current;
      });
    });
  }

  onLinkageTypeChange(linkageTypeId: TabBarId | null): void {
    this.selectedLinkageTypeId.set(linkageTypeId);
    this.searchTerm.set('');
    this.clearSelection();
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value ?? '');
  }

  onBulkCommentInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.bulkComment.set(target.value ?? '');
  }

  isProfessorSelectable(professor: ProfessorLoadItem): boolean {
    return (
      this.supportsBulkActions() &&
      professor.idCargaDocente != null &&
      resolveProfessorCurrentStateId(professor) != null &&
      (professor.estadosSiguientes?.length ?? 0) > 0
    );
  }

  isProfessorSelected(professor: ProfessorLoadItem): boolean {
    return (
      professor.idCargaDocente != null &&
      this.selectedLoadIds().has(professor.idCargaDocente)
    );
  }

  onToggleProfessorSelection(professor: ProfessorLoadItem, checked: boolean): void {
    const idCargaDocente = professor.idCargaDocente;
    if (idCargaDocente == null || !this.isProfessorSelectable(professor)) {
      return;
    }

    this.selectedLoadIds.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(idCargaDocente);
      } else {
        next.delete(idCargaDocente);
      }
      return next;
    });
  }

  onToggleSelectAllVisible(checked: boolean): void {
    const selectableIds = this.selectableVisibleProfessors()
      .map((professor) => professor.idCargaDocente)
      .filter((id): id is number => id != null);

    this.selectedLoadIds.update((current) => {
      const next = new Set(current);
      for (const id of selectableIds) {
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  }

  clearSelection(): void {
    this.selectedLoadIds.set(new Set());
    this.bulkComment.set('');
    this.pendingBulkState.set(null);
  }

  requestBulkStateChange(destino: ProfessorLoadState): void {
    if (
      !this.selectedCount() ||
      destino.id == null ||
      this.isSubmittingBulk()
    ) {
      return;
    }

    this.pendingBulkState.set(destino);
  }

  onFloatingActionClick(action: FloatingActionItem): void {
    const stateId = Number(action.id);
    const destino = this.commonNextStates().find(
      (state) => state.id === stateId,
    );
    if (destino) {
      this.requestBulkStateChange(destino);
    }
  }

  cancelBulkConfirmation(): void {
    if (this.isSubmittingBulk()) {
      return;
    }

    this.pendingBulkState.set(null);
  }

  async confirmBulkStateChange(): Promise<void> {
    const destino = this.pendingBulkState();
    const bulkSubmit = this.verificationApi.changeProfessorLoadStateBulk?.bind(
      this.verificationApi,
    );

    if (!destino?.id || !bulkSubmit || this.isSubmittingBulk()) {
      return;
    }

    const cargas: BulkChangeProfessorLoadStateItem[] = [];
    for (const professor of this.selectedProfessors()) {
      const idEstado = resolveProfessorCurrentStateId(professor);
      if (professor.idCargaDocente != null && idEstado != null) {
        cargas.push({
          idCargaDocente: professor.idCargaDocente,
          idEstado,
        });
      }
    }

    if (!cargas.length) {
      this.pendingBulkState.set(null);
      return;
    }

    const comentario = this.bulkComment().trim();
    const destinationLabel =
      destino.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL;

    this.isSubmittingBulk.set(true);
    try {
      await firstValueFrom(
        bulkSubmit({
          cargas,
          idEstadoDestino: destino.id,
          comentario: comentario || null,
        }),
      );

      this.clearSelection();
      this.linkageBundleResource.reload();
      this.loadsChanged.emit();
    } catch (error) {
      console.error('Error en cambio de estado masivo:', error);
    } finally {
      this.isSubmittingBulk.set(false);
      this.pendingBulkState.set(null);
    }
  }

  openSummaryModal(professor: ProfessorLoadItem): void {
    this.summaryProfessor.set(professor);
    this.isSummaryModalOpen.set(true);
  }

  closeSummaryModal(): void {
    this.isSummaryModalOpen.set(false);
    this.summaryProfessor.set(null);
  }

  onLoadStateChanged(): void {
    this.linkageBundleResource.reload();
    this.loadsChanged.emit();
  }

  professorDisplayName(professor: ProfessorLoadItem): string {
    return professorLoadDisplayName(professor);
  }

  professorCategory(professor: ProfessorLoadItem): string | null {
    return professorCategorySubtitle(professor);
  }

  professorStatusBadge(
    professor: ProfessorLoadItem,
  ): VerificationStatusBadge | null {
    const status = professorLoadStatus(professor.estadoCarga);
    if (!status) {
      return null;
    }

    return buildVerificationBadge(status.label, status.tone);
  }

  activitiesBadge(professor: ProfessorLoadItem): VerificationStatusBadge {
    if (hasProfessorActivities(professor)) {
      return buildVerificationBadge('Con actividades', 'brand');
    }

    return buildVerificationBadge('Sin actividades', 'warning');
  }

  onceMesesBadge(professor: ProfessorLoadItem): VerificationStatusBadge | null {
    if (!isOnceMesesProfessor(professor.onceMeses)) {
      return null;
    }

    return buildVerificationBadge('11 meses', 'info');
  }

  professorHoursInfo(professor: ProfessorLoadItem): ProfessorCardHoursInfo {
    return resolveProfessorHoursInfo(professor, this.selectedLinkageType());
  }

  professorContractLabel(professor: ProfessorLoadItem): string {
    return resolveProfessorContractLabel(professor, this.selectedLinkageType());
  }

  professorDateRangeLabel(professor: ProfessorLoadItem): string | null {
    return resolveProfessorDateRangeLabel(professor);
  }

  professorActivityBlocks(
    professor: ProfessorLoadItem,
  ): ProfessorActivityBlockBadge[] {
    return mapActivityBlockBadges(professor.horasPorBloque);
  }

  private buildProfessorsMap(
    bundle: LinkageTypeWithProfessorsItem[],
    idCoordinacion: number,
  ): Record<number, ProfessorLoadItem[]> {
    const map: Record<number, ProfessorLoadItem[]> = {};

    forNext(bundle, (item) => {
      const professors: ProfessorLoadItem[] = [];

      forNext(item.docentes ?? [], (professor) => {
        if (professor.idCoordinacion === idCoordinacion) {
          professors.push(professor);
        }
      });

      map[item.id] = professors;
    });

    return map;
  }
}
