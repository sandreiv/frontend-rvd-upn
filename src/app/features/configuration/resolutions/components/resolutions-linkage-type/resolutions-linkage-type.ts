import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { TabBar } from '../../../../../shared/ui/tab-bar/tab-bar';
import {
  TabBarId,
  TabBarItem,
} from '../../../../../shared/ui/tab-bar/tab-bar.types';

import { Dropdown } from '../../../../../shared/ui/dropdown/dropdown/dropdown';
import { Item } from '../../../../../shared/ui/dropdown/item/item';
import { Icon } from '../../../../../shared/ui/icon/icon';

import { forNext } from '../../../../../core/utils/for-next.function';

import { CoordinationItem } from '../../../professor-preload/model/coordination.model';

import {
  AssignResolutionPayload,
  GenerateResolutionDocumentPayload,
  ResolutionLinkageTypeWithProfessorsItem,
  ResolutionProfessorLoadItem,
} from '../../model/resolutions.model';

import {
  linkageTypeLabel,
} from '../../../professor-preload/model/linkage-type.model';

import {
  BulkChangeProfessorLoadStateItem,
  BulkChangeProfessorLoadStateRequest,
  ChangeProfessorLoadStateRequest,
  ProfessorLoadBadgeTone,
  professorLoadDisplayName,
  ProfessorLoadState,
  professorLoadStatus,
} from '../../../professor-preload/model/professor-load.model';

import { isOnceMesesProfessor } from '../../../professor-preload/model/professor-form.config';

import { ResolutionsService } from '../../data/resolutions.service';
import { AppIconName } from '../../../../../shared/ui/icon/icons';
import { ResolutionsProfessorSummaryModal } from '../resolutions-professor-summary-modal/resolutions-professor-summary-modal';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { finalize } from 'rxjs';
import { Checkbox } from '../../../../../shared/components/form/input/checkbox';
import { Button } from '../../../../../shared/ui/button/button';
import { AssignResolutionsModal } from '../assign-resolutions-modal/assign-resolutions-modal';
import { GenerateResolutionDocumentModal } from '../generate-resolution-document-modal/generate-resolution-document-modal';

type BadgeTone = ProfessorLoadBadgeTone;

type ResolutionFilter = 'SIN_RESOLUCION' | 'CON_RESOLUCION' | 'DOCUMENTO_GENERADO';

interface StatusBadge {
  label: string;
  badgeClass: string;
  dotClass: string;
}

interface ProfessorMenuAction {
  id: 'resumen' | 'eliminar-resolucion';
  label: string;
  icon: AppIconName;
  className?: string;
}

const BADGE_BASE =
  'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium';

const DOT_BASE = 'size-1.5 rounded-full';

const BADGE_TONES: Record<BadgeTone, { badge: string; dot: string }> = {
  success: {
    badge:
      'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
    dot: 'bg-success-600 dark:bg-success-400',
  },
  brand: {
    badge:
      'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400',
    dot: 'bg-brand-600 dark:bg-brand-400',
  },
  warning: {
    badge:
      'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
    dot: 'bg-warning-500 dark:bg-warning-400',
  },
  error: {
    badge:
      'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
    dot: 'bg-error-500 dark:bg-error-400',
  },
  gray: {
    badge:
      'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
    dot: 'bg-gray-400 dark:bg-gray-500',
  },
  info: {
    badge:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/30',
    dot: 'bg-blue-500',
  },
  purple: {
    badge:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/30',
    dot: 'bg-purple-500',
  },
};

const ON_REGISTER_STATE = '0';

@Component({
  selector: 'app-resolutions-linkage-type',
  imports: [TabBar, Icon, ResolutionsProfessorSummaryModal, NewModal, Dropdown, Item, Checkbox, Button, AssignResolutionsModal, GenerateResolutionDocumentModal],
  templateUrl: './resolutions-linkage-type.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsLinkageType {
  private readonly resolutionsService = inject(ResolutionsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly coordinations = input.required<CoordinationItem[]>();
  readonly coordinationIds = computed(() =>
    this.coordinations().map((item) => item.id),
  );

  readonly selectedLinkageTypeId = signal<TabBarId | null>(null);

  readonly openMenuKey = signal<string | null>(null);
  readonly isSummaryModalOpen = signal(false);
  readonly summaryProfessor = signal<ResolutionProfessorLoadItem | null>(null);

  readonly showDeleteModal = signal(false);
  readonly showDeleteNormModal = signal(false);
  readonly professorToDelete = signal<ResolutionProfessorLoadItem | null>(null);
  readonly professorToDeleteNorm = signal<ResolutionProfessorLoadItem | null>(null);
  readonly isRemovingResolution = signal(false);
  readonly isRemovingNorm = signal(false);

  readonly isAssignResolutionModalOpen = signal(false);
  readonly isGenerateResolutionModalOpen = signal(false);

  readonly professorSearchTerm = signal('');
  readonly resolutionFilter = signal<ResolutionFilter>('SIN_RESOLUCION');

  readonly selectedLoadIds = signal<Set<number>>(new Set());
  readonly isSubmittingBulk = signal(false);

  readonly selectedDestinationState = signal<ProfessorLoadState | null>(null);

  readonly professorMenuActions: ProfessorMenuAction[] = [
    {
      id: 'resumen',
      label: 'Resumen del docente',
      icon: 'userCircle',
    },
    {
      id: 'eliminar-resolucion',
      label: 'Eliminar resolución',
      icon: 'delete',
      className: 'text-error-600 dark:text-error-400',
    },
  ];

  readonly linkageBundleResource = rxResource({
    params: () => {
      const coordinations = this.coordinations();
      const idsCoordinacion = this.coordinationIds();
      const idConvocatoria = coordinations[0]?.idConvocatoria;
    

      if (
        idConvocatoria == null ||
        !idsCoordinacion.length ||
        idsCoordinacion.some((id) => id == null)
      ) {
        return undefined;
      }

      return {
        idConvocatoria,
        idsCoordinacion
      };
    },
    stream: ({ params }) =>
      this.resolutionsService.listLinkageTypesWithProfessors(
        params.idConvocatoria,
        params.idsCoordinacion,
      ),
    defaultValue: [] as ResolutionLinkageTypeWithProfessorsItem[],
  });

  readonly nextStatesResource = rxResource({
    params: () => {
      if (!this.canGenerateResolution()) {
        return undefined;
      }

      const idEstado = this.selectedCurrentStateId();

      return idEstado == null ? undefined : { idEstado };
    },
    stream: ({ params }) =>
      this.resolutionsService.listNextLoadStates(params.idEstado),
    defaultValue: [] as ProfessorLoadState[],
  });

  readonly menuNextStatesResource = rxResource({
    params: () => {
      const professor = this.menuProfessor();

      if (
        !professor?.resolucion.numeroResolucion?.trim() ||
        professor.resolucion.idDocumentoVinculacion == null
      ) {
        return undefined;
      }

      const idEstado = this.professorCurrentStateId(professor);

      return idEstado == null ? undefined : { idEstado };
    },
    stream: ({ params }) =>
      this.resolutionsService.listNextLoadStates(params.idEstado),
    defaultValue: [] as ProfessorLoadState[],
  });

  readonly linkageTypes = computed(() =>
    this.linkageBundleResource.value(),
  );

  readonly isLoadingLinkageTypes = computed(() =>
    this.linkageBundleResource.isLoading(),
  );

  readonly professorsByLinkageType = computed(() =>
    this.buildProfessorsMap(
      this.linkageTypes(),
    ),
  );

  readonly nextStates = computed(() =>
    this.nextStatesResource.isLoading()
      ? []
      : this.nextStatesResource.value(),
  );

  readonly menuNextStates = computed(() =>
    this.menuNextStatesResource.isLoading()
      ? []
      : this.menuNextStatesResource.value(),
  );

  readonly currentProfessors = computed(() => {
    const selectedId = this.selectedLinkageTypeId();

    if (selectedId == null) {
      return [];
    }

    return this.professorsByLinkageType()[Number(selectedId)] ?? [];
  });

  readonly summaryCoordinationName = computed(() => {
    const professor = this.summaryProfessor();

    if (professor?.idCoordinacion == null) {
      return '';
    }

    return professor.nombreCoordinacion || '';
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

  readonly selectedLinkageTypeLabel = computed(() => {
    const selectedId = this.selectedLinkageTypeId();

    const linkageType =
      this.linkageTypes().find((item) => item.id === selectedId) ?? null;

    return linkageType ? linkageTypeLabel(linkageType) : '-';
  });

  readonly selectedLinkageType = computed(() => {
    const selectedId = this.selectedLinkageTypeId();

    return (
      this.linkageTypes().find((item) => item.id === selectedId) ?? null
    );
  });

  readonly linkageTypeTabs = computed<TabBarItem[]>(() => {
    const professorsByType = this.professorsByLinkageType();

    return this.linkageTypes().map((item) => {
      const professors = professorsByType[item.id] ?? [];

      const verified = professors.filter(
        (professor) =>
          (professor.estadoCarga?.orden ?? '').trim() !==
          ON_REGISTER_STATE,
      ).length;

      return {
        id: item.id,
        label: linkageTypeLabel(item),
        badge: `${verified}/${professors.length}`,
      };
    });
  });

  readonly hasAnyLinkageType = computed(
    () => this.linkageTypeTabs().length > 0,
  );

  readonly filteredProfessors = computed(() => {
    const professors = this.currentProfessors();
    const searchTerm = this.professorSearchTerm().trim().toLowerCase();
    const filter = this.resolutionFilter();

    return professors.filter((professor) => {
      const hasResolution = !!professor.resolucion.numeroResolucion?.trim();
      const hasLinkageDocument = professor.resolucion.idDocumentoVinculacion != null;

      const matchesFilter =
        filter === 'SIN_RESOLUCION'
          ? !hasResolution
          : filter === 'CON_RESOLUCION'
            ? hasResolution && !hasLinkageDocument
            : hasResolution && hasLinkageDocument;

      const matchesSearch =
        !searchTerm ||
        [
          this.professorDisplayName(professor),
          professor.documentoIdentidad,
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(searchTerm),
        );

      return matchesFilter && matchesSearch;
    });
  });

  readonly selectableVisibleProfessors = computed(() =>
    this.filteredProfessors().filter(
      (professor) => professor.idCargaDocente != null,
    ),
  );

  readonly selectedProfessors = computed(() => {
    const selectedIds = this.selectedLoadIds();

    return Object.values(this.professorsByLinkageType())
      .flat()
      .filter(
        (professor) =>
          professor.idCargaDocente != null &&
          selectedIds.has(professor.idCargaDocente),
      );
  });

  readonly selectedCount = computed(
    () => this.selectedProfessors().length,
  );

  readonly areAllVisibleSelectableSelected = computed(() => {
    const visible = this.selectableVisibleProfessors();

    if (!visible.length) {
      return false;
    }

    const selected = this.selectedLoadIds();

    return visible.every(
      (professor) =>
        professor.idCargaDocente != null &&
        selected.has(professor.idCargaDocente),
    );
  });

  readonly canUseBulkSelection = computed(
    () => this.resolutionFilter() !== 'DOCUMENTO_GENERADO',
  );

  readonly canAssignResolution = computed(() => {
    const selected = this.selectedProfessors();

    return (
      selected.length > 0 &&
      selected.every(
        (professor) => !professor.resolucion.numeroResolucion?.trim(),
      )
    );
  });

  readonly canGenerateResolution = computed(() => {
    const selected = this.selectedProfessors();

    return (
      selected.length > 0 &&
      selected.every(
        (professor) => !!professor.resolucion.numeroResolucion?.trim() && professor.resolucion.idDocumentoVinculacion == null,
      )
    );
  });

  readonly selectedCurrentStateId = computed(() => {
    const professors = this.selectedProfessors();

    if (!professors.length) {
      return null;
    }

    const stateIds = professors.map((professor) =>
      this.professorCurrentStateId(professor),
    );

    if (stateIds.some((id) => id == null)) {
      return null;
    }

    const uniqueIds = new Set(stateIds);

    return uniqueIds.size === 1 ? stateIds[0] : null;
  });

  readonly menuProfessor = computed(() => {
    const menuKey = this.openMenuKey();

    if (!menuKey) {
      return null;
    }

    return (
      Object.values(this.professorsByLinkageType())
        .flat()
        .find((professor) => this.professorMenuKey(professor) === menuKey) ??
      null
    );
  });

  readonly deleteModalTitle = computed(() => '¿Eliminar resolución?');
  readonly deleteNormModalTitle = computed(() => '¿Eliminar documento y norma?');

  readonly deleteModalMessage = computed(() => {
    const professor = this.professorToDelete();
    if (!professor) {
      return '';
    }

    return `¿Está seguro de eliminar la resolución ${professor.resolucion.numeroResolucion} del docente ${this.professorDisplayName(professor)}? Esta acción requiere confirmación.`;
  });
  readonly deleteNormModalMessage = computed(() => {
    const professor = this.professorToDeleteNorm();
    if (!professor) {
      return '';
    }

    return `¿Está seguro de eliminar el documento generado y desvincular la norma del docente ${this.professorDisplayName(professor)}? El número y las fechas de la resolución se conservarán.`;
  });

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
  }

  assignResolutions(): void {
    if (!this.canAssignResolution()) {
      return;
    }

    this.isAssignResolutionModalOpen.set(true);
  }

  onAssignResolutions(payload: AssignResolutionPayload): void {
    if (this.isSubmittingBulk()) {
      return;
    }

    this.isSubmittingBulk.set(true);

    this.resolutionsService
      .assignResolutionsNumbers(payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmittingBulk.set(false)),
      )
      .subscribe({
        next: () => {
          this.isAssignResolutionModalOpen.set(false);
          this.clearSelection();
          this.linkageBundleResource.reload();
        },
      });
  }

  confirmDeleteResolution(): void {
    const professor = this.professorToDelete();

    if (!professor?.idCargaDocente || this.isRemovingResolution()) {
      return;
    }

    this.isRemovingResolution.set(true);

    this.resolutionsService
      .removeResolutionNumber(professor.idCargaDocente)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isRemovingResolution.set(false)),
      )
      .subscribe({
        next: () => {
          this.closeDeleteModal();
          this.clearSelection();
          this.linkageBundleResource.reload();
        },
      });
  }

  generateResolutionDocument(destino: ProfessorLoadState): void {
    if (!this.canGenerateResolution() || this.isSubmittingBulk() || destino.id == null) {
      return;
    }

    this.selectedDestinationState.set(destino);
    this.isGenerateResolutionModalOpen.set(true);
  }

  onGenerateResolutionDocument(payload: GenerateResolutionDocumentPayload): void {
    if (this.isSubmittingBulk()) {
      return;
    }

    const destino = this.selectedDestinationState();
    if (destino?.id == null) {
      return;
    }

    const dtoState: BulkChangeProfessorLoadStateRequest = {
      cargas: this.selectedProfessors()
        .filter(
          (professor): professor is typeof professor & {
            idCargaDocente: number;
          } => professor.idCargaDocente != null,
        )
        .map((professor) => ({
          idCargaDocente: professor.idCargaDocente,
          idEstado: this.professorCurrentStateId(professor),
        }))
        .filter(
          (item): item is BulkChangeProfessorLoadStateItem =>
            item.idEstado != null,
        ),
      idEstadoDestino: destino.id,
    };
    if (dtoState.cargas.length === 0) {
      return;
    }

    this.isSubmittingBulk.set(true);
    this.resolutionsService
      .generateNormDocument(payload, dtoState)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmittingBulk.set(false)),
      )
      .subscribe({
        next: (response) => {
          const blob = response.body;
          if (!blob) {
            return;
          }

          const contentDisposition = response.headers.get('Content-Disposition');
          const fileName = this.getFileNameFromHeader(contentDisposition) ?? 'Resolucion.pdf';

          const url = URL.createObjectURL(blob);

          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;

          document.body.appendChild(link);
          link.click();
          link.remove();

          setTimeout(() => URL.revokeObjectURL(url), 1000);

          this.isGenerateResolutionModalOpen.set(false);
          this.clearSelection();
          this.linkageBundleResource.reload();
        },
      });
  }

  onExecuteDeleteNorm(professor: ResolutionProfessorLoadItem, destino: ProfessorLoadState): void {
    if (!professor.resolucion.numeroResolucion?.trim() || professor.resolucion.idDocumentoVinculacion == null || destino.id == null) {
      return;
    }

    this.professorToDeleteNorm.set(professor);
    this.selectedDestinationState.set(destino);
    this.showDeleteNormModal.set(true);
  }

  confirmDeleteNorm(): void {
    const professor = this.professorToDeleteNorm();
    const destino = this.selectedDestinationState();
    const idEstado = professor
      ? this.professorCurrentStateId(professor)
      : null;

    if (
      professor?.idCargaDocente == null ||
      idEstado == null ||
      destino?.id == null ||
      this.isRemovingNorm()
    ) {
      return;
    }

    const dtoState: ChangeProfessorLoadStateRequest = {
      idCargaDocente: professor.idCargaDocente,
      idEstado,
      idEstadoDestino: destino.id,
    };

    this.isRemovingNorm.set(true);

    this.resolutionsService
      .removeNormDocument(professor.idCargaDocente, dtoState)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isRemovingNorm.set(false)),
      )
      .subscribe({
        next: () => {
          this.closeDeleteNormModal();
          this.clearSelection();
          this.linkageBundleResource.reload();
        },
      });
  }

  onLinkageTypeChange(linkageTypeId: TabBarId | null): void {
    this.selectedLinkageTypeId.set(linkageTypeId);
    this.professorSearchTerm.set('');
    this.clearSelection();
    this.closeProfessorMenu();
  }

  onResolutionFilterChange(filter: ResolutionFilter): void {
    if (this.resolutionFilter() === filter) {
      return;
    }

    this.resolutionFilter.set(filter);
    this.clearSelection();
  }

  onProfessorSearchChange(value: string): void {
    this.professorSearchTerm.set(value);
  }

  professorMenuKey(professor: ResolutionProfessorLoadItem): string {
    return `professor-${professor.idCargaDocente}`;
  }

  toggleProfessorMenu(menuKey: string): void {
    this.openMenuKey.update((current) =>
      current === menuKey ? null : menuKey,
    );
  }

  closeProfessorMenu(): void {
    this.openMenuKey.set(null);
  }

  onProfessorMenuAction(
    actionId: ProfessorMenuAction['id'],
    professor: ResolutionProfessorLoadItem,
  ): void {
    this.closeProfessorMenu();

    switch (actionId) {
      case 'resumen':
        this.summaryProfessor.set(professor);
        this.isSummaryModalOpen.set(true);
        break;

      case 'eliminar-resolucion':
        if (!professor.resolucion.numeroResolucion?.trim() || professor.resolucion.idDocumentoVinculacion != null) {
          return;
        }

        this.professorToDelete.set(professor);
        this.showDeleteModal.set(true);
        break;
    }
  }

  closeSummaryModal(): void {
    this.isSummaryModalOpen.set(false);
    this.summaryProfessor.set(null);
  }

  closeDeleteModal(): void {
    this.showDeleteModal.set(false);
    this.professorToDelete.set(null);
  }

  closeDeleteNormModal(): void {
    this.showDeleteNormModal.set(false);
    this.professorToDeleteNorm.set(null);
  }

  closeGenerateResolutionModal(): void {
    this.isGenerateResolutionModalOpen.set(false);
    this.selectedDestinationState.set(null);
  }

  professorDisplayName(professor: ResolutionProfessorLoadItem): string {
    return professorLoadDisplayName(professor);
  }

  isProfessorSelected(professor: ResolutionProfessorLoadItem): boolean {
    return (
      professor.idCargaDocente != null &&
      this.selectedLoadIds().has(professor.idCargaDocente)
    );
  }

  onToggleProfessorSelection(professor: ResolutionProfessorLoadItem, checked: boolean): void {
    const id = professor.idCargaDocente;

    if (id == null || !this.canUseBulkSelection() || this.isSubmittingBulk()) {
      return;
    }

    if (checked && !this.canSelectProfessor(professor)) {
      return;
    }

    this.selectedLoadIds.update((current) => {
      const next = new Set(current);

      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }

      return next;
    });
  }

  onToggleSelectAllVisible(checked: boolean): void {
    if (this.isSubmittingBulk() || !this.canUseBulkSelection()) {
      return;
    }

    const visible = this.selectableVisibleProfessors();
    const selected = this.selectedProfessors();

    this.selectedLoadIds.update((current) => {
      const next = new Set(current);

      if (!checked) {
        visible.forEach((professor) => {
          if (professor.idCargaDocente != null) {
            next.delete(professor.idCargaDocente);
          }
        });

        return next;
      }

      const selectedHasResolution =
        selected.length > 0
          ? !!selected[0].resolucion.numeroResolucion?.trim()
          : null;

      visible.forEach((professor) => {
        const id = professor.idCargaDocente;

        if (id == null) {
          return;
        }

        const professorHasResolution = !!professor.resolucion.numeroResolucion?.trim();

        if (
          selectedHasResolution === null ||
          selectedHasResolution === professorHasResolution
        ) {
          next.add(id);
        }
      });

      return next;
    });
  }

  clearSelection(): void {
    this.selectedLoadIds.set(new Set());
  }

  professorStatusBadge(
    professor: ResolutionProfessorLoadItem,
  ): StatusBadge | null {
    const status = professorLoadStatus(professor.estadoCarga);

    if (!status) {
      return null;
    }

    return this.buildStatusBadge(status.label, status.tone);
  }

  activitiesStatusBadge(
    professor: ResolutionProfessorLoadItem,
  ): StatusBadge | null {
    if (professor.tieneActividades !== 1) {
      return null;
    }

    return this.buildStatusBadge('Con actividades', 'brand');
  }

  onceMesesBadge(
    professor: ResolutionProfessorLoadItem,
  ): StatusBadge | null {
    if (!isOnceMesesProfessor(professor.onceMeses)) {
      return null;
    }

    return this.buildStatusBadge('11 meses', 'info');
  }

  private getFileNameFromHeader(header: string | null): string | null {
    if (!header) {
      return null;
    }

    // Prioriza filename* porque admite nombres codificados en UTF-8.
    const encodedMatch = header.match(/filename\*=UTF-8''([^;]+)/i);
    if (encodedMatch?.[1]) {
      return decodeURIComponent(encodedMatch[1].trim());
    }

    const match = header.match(/filename="?([^";]+)"?/i);

    return match?.[1]?.trim() ?? null;
  }

  private buildProfessorsMap(
    bundle: ResolutionLinkageTypeWithProfessorsItem[]
  ): Record<number, ResolutionProfessorLoadItem[]> {
    const map: Record<number, ResolutionProfessorLoadItem[]> = {};

    forNext(bundle, (item) => {
      map[item.id] = item.docentes ?? [];
    });

    return map;
  }

  private buildStatusBadge(
    label: string,
    tone: BadgeTone,
  ): StatusBadge {
    const palette = BADGE_TONES[tone];

    return {
      label,
      badgeClass: `${BADGE_BASE} ${palette.badge}`,
      dotClass: `${DOT_BASE} ${palette.dot}`,
    };
  }

  private professorCurrentStateId(professor: ResolutionProfessorLoadItem): number | null {
    return professor.idEstado ?? professor.estadoCarga?.id ?? null;
  }

  private canSelectProfessor(professor: ResolutionProfessorLoadItem): boolean {
    const selected = this.selectedProfessors();

    if (!selected.length) {
      return true;
    }

    const selectedHaveResolution = !!selected[0].resolucion.numeroResolucion?.trim();
    const professorHasResolution = !!professor.resolucion.numeroResolucion?.trim();

    return selectedHaveResolution === professorHasResolution;
  }
}