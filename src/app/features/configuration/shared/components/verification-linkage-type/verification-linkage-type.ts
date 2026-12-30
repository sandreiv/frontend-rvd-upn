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
import { FloatingActionItem } from '../../../../../shared/ui/floating-action-bar/floating-action-bar.types';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { NewModalVariantName } from '../../../../../shared/ui/icon/icons';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import {
  esTransicionRetroceso,
  ordenarEstadosRechazoPrimero,
  tonoBarraFlotanteEstado,
  varianteModalConfirmacionEstado,
} from '../../../../../shared/models/acciones-estado-carga.model';
import { TabBar } from '../../../../../shared/ui/tab-bar/tab-bar';
import { TabBarId, TabBarItem } from '../../../../../shared/ui/tab-bar/tab-bar.types';
import { DeanVerificationService } from '../../../dean-verification/data/dean-verification.service';
import { ProfessorSummaryModal } from '../../../dean-verification/components/professor-summary-modal/professor-summary-modal';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import {
  linkageTypeLabel,
  LinkageTypeWithProfessorsItem,
} from '../../../professor-preload/model/linkage-type.model';
import {
  BulkChangeProfessorLoadStateItem,
  professorLoadDisplayName,
  ProfessorLoadItem,
  ProfessorLoadState,
  professorLoadStatus,
} from '../../../professor-preload/model/professor-load.model';
import { formatCurrencyValue } from '../../../../../shared/utils/currency.util';
import { VERIFICATION_API, VerificationApi } from '../../verification-api.token';
import { VerificationProfessorCard } from './components/verification-professor-card/verification-professor-card';
import {
  EMPTY_PLACEHOLDER,
  intersectNextStates,
  isPlantLinkageType,
  professorCategorySubtitle,
  resolveProfessorCurrentStateId,
  sumSelectedProfessorsBudget,
} from './verification-card.model';

const DEFAULT_FALLBACK_STATE_LABEL = 'Cambiar estado';
const PROCESSING_ACTION_LABEL = 'Procesando...';
const SINGULAR_PROFESSOR_LABEL = 'docente';
const PLURAL_PROFESSOR_LABEL = 'docentes';

@Component({
  selector: 'app-verification-linkage-type',
  imports: [
    TabBar,
    Checkbox,
    FloatingActionBar,
    Icon,
    NewModal,
    ProfessorSummaryModal,
    VerificationProfessorCard,
  ],
  templateUrl: './verification-linkage-type.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificationLinkageType {
  private readonly verificationApi: VerificationApi =
    inject(VERIFICATION_API, { optional: true }) ?? inject(DeanVerificationService);

  readonly coordination = input.required<CoordinationItem>();
  readonly showSelectionBudget = input(false);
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

      return { idConvocatoria: coordination.idConvocatoria, idCoordinacion: coordination.id };
    },
    stream: ({ params }) =>
      this.verificationApi.listLinkageTypesWithProfessors(
        params.idConvocatoria,
        params.idCoordinacion,
      ),
    defaultValue: [] as LinkageTypeWithProfessorsItem[],
  });

  readonly linkageTypes = computed<LinkageTypeWithProfessorsItem[]>(() =>
    this.linkageBundleResource.hasValue() ? this.linkageBundleResource.value() : [],
  );

  readonly isLoadingLinkageTypes = computed(() => this.linkageBundleResource.isLoading());

  readonly isLoadingProfessors = computed(() => this.linkageBundleResource.isLoading());

  readonly professorsByLinkageType = computed(() =>
    this.buildProfessorsMap(this.linkageTypes(), this.coordination().id),
  );

  readonly selectedLinkageType = computed<LinkageTypeWithProfessorsItem | null>(() => {
    const selectedId = this.selectedLinkageTypeId();
    if (selectedId == null) {
      return null;
    }

    return this.linkageTypes().find((item) => item.id === selectedId) ?? null;
  });

  readonly selectedLinkageTypeLabel = computed(() => {
    const linkageType = this.selectedLinkageType();
    return linkageType ? linkageTypeLabel(linkageType) : EMPTY_PLACEHOLDER;
  });

  readonly summaryLinkageTypeLabel = computed(() => {
    const idTipo = this.summaryProfessor()?.idTipoVinculacionConvocatoria;
    const linkageType =
      idTipo == null
        ? null
        : (this.linkageTypes().find((item) => item.idTipoVinculacionConvocatoria === idTipo) ??
          null);

    return linkageType ? linkageTypeLabel(linkageType) : this.selectedLinkageTypeLabel();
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

    return professors.filter((professor) => this.matchesProfessorQuery(professor, query));
  });

  readonly selectableVisibleProfessors = computed<ProfessorLoadItem[]>(() =>
    this.filteredProfessors().filter((professor) => this.isProfessorSelectable(professor)),
  );

  readonly selectedProfessors = computed<ProfessorLoadItem[]>(() => {
    const selectedIds = this.selectedLoadIds();
    if (!selectedIds.size) {
      return [];
    }

    return this.currentProfessors().filter(
      (professor) => professor.idCargaDocente != null && selectedIds.has(professor.idCargaDocente),
    );
  });

  readonly selectedCount = computed(() => this.selectedProfessors().length);

  readonly selectedBudgetTotal = computed(() =>
    sumSelectedProfessorsBudget(this.selectedProfessors()),
  );

  readonly selectedBudgetLabel = computed<string | null>(() => {
    if (
      !this.showSelectionBudget() ||
      isPlantLinkageType(this.selectedLinkageType())
    ) {
      return null;
    }

    const total = this.selectedBudgetTotal();
    return total > 0 ? formatCurrencyValue(total) : null;
  });

  readonly areAllVisibleSelectableSelected = computed(() => {
    const selectable = this.selectableVisibleProfessors();
    if (!selectable.length) {
      return false;
    }

    const selected = this.selectedLoadIds();
    return selectable.every(
      (professor) => professor.idCargaDocente != null && selected.has(professor.idCargaDocente),
    );
  });

  readonly ordenEstadoReferencia = computed<string | null>(
    () => this.selectedProfessors()[0]?.estadoCarga?.orden ?? null,
  );

  readonly commonNextStates = computed<ProfessorLoadState[]>(() =>
    ordenarEstadosRechazoPrimero(
      intersectNextStates(this.selectedProfessors()),
      this.ordenEstadoReferencia(),
    ),
  );

  readonly floatingActions = computed<FloatingActionItem[]>(() => {
    const seleccionados = this.selectedProfessors();

    return this.commonNextStates()
      .filter((estado): estado is ProfessorLoadState & { id: number } => estado.id != null)
      .map((estado) => {
        const todosRetroceso =
          seleccionados.length > 0 &&
          seleccionados.every((docente) =>
            esTransicionRetroceso(docente.estadoCarga?.orden, estado.orden),
          );

        return {
          id: String(estado.id),
          label: this.isSubmittingBulk()
            ? PROCESSING_ACTION_LABEL
            : estado.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL,
          tone: todosRetroceso
            ? 'danger'
            : tonoBarraFlotanteEstado(this.ordenEstadoReferencia(), estado.orden),
          disabled: this.isSubmittingBulk(),
        };
      });
  });

  readonly varianteModalConfirmacion = computed<NewModalVariantName>(() =>
    varianteModalConfirmacionEstado(
      this.ordenEstadoReferencia(),
      this.pendingBulkState()?.orden,
    ),
  );

  readonly supportsBulkActions = computed(
    () => typeof this.verificationApi.changeProfessorLoadStateBulk === 'function',
  );

  readonly confirmModalTitle = computed(() => {
    const label = this.pendingBulkState()?.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL;
    return `Confirmar: ${label}`;
  });

  readonly confirmModalMessage = computed(() => {
    const count = this.selectedCount();
    const destino = this.pendingBulkState()?.nombre?.trim() || DEFAULT_FALLBACK_STATE_LABEL;
    const noun = count === 1 ? SINGULAR_PROFESSOR_LABEL : PLURAL_PROFESSOR_LABEL;
    const budgetLabel = this.selectedBudgetLabel();
    const budgetNote = budgetLabel ? ` por un total de ${budgetLabel}` : '';
    const commentNote = this.bulkComment().trim()
      ? ' Se adjuntará el comentario escrito al historial de cada carga.'
      : '';

    return `¿Deseas cambiar el estado de ${count} ${noun}${budgetNote} a "${destino}"?${commentNote}`;
  });

  readonly linkageTypeTabs = computed<TabBarItem[]>(() => {
    const professorsByType = this.professorsByLinkageType();

    return this.linkageTypes().map((item) => ({
      id: item.id,
      label: linkageTypeLabel(item),
      badge: String((professorsByType[item.id] ?? []).length),
    }));
  });

  readonly hasAnyLinkageType = computed(() => this.linkageTypeTabs().length > 0);

  constructor() {
    effect(() => {
      const tabs = this.linkageTypeTabs();
      const currentId = this.selectedLinkageTypeId();

      if (!tabs.length) {
        this.selectedLinkageTypeId.set(null);
        return;
      }

      if (!tabs.some((tab) => tab.id === currentId)) {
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
    return professor.idCargaDocente != null && this.selectedLoadIds().has(professor.idCargaDocente);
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

  onFloatingActionClick(action: FloatingActionItem): void {
    const stateId = Number(action.id);
    const destino = this.commonNextStates().find((state) => state.id === stateId);
    if (!destino || !this.selectedCount() || this.isSubmittingBulk()) {
      return;
    }

    this.pendingBulkState.set(destino);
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

    const cargas = this.buildBulkItems();
    if (!cargas.length) {
      this.pendingBulkState.set(null);
      return;
    }

    const comentario = this.bulkComment().trim();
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

  private buildBulkItems(): BulkChangeProfessorLoadStateItem[] {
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
    return cargas;
  }

  private matchesProfessorQuery(professor: ProfessorLoadItem, query: string): boolean {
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
  }

  private buildProfessorsMap(
    bundle: LinkageTypeWithProfessorsItem[],
    idCoordinacion: number,
  ): Record<number, ProfessorLoadItem[]> {
    const map: Record<number, ProfessorLoadItem[]> = {};

    forNext(bundle, (item) => {
      map[item.id] = (item.docentes ?? []).filter(
        (professor) => professor.idCoordinacion === idCoordinacion,
      );
    });

    return map;
  }
}
