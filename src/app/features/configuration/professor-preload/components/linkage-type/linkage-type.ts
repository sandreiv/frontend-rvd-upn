import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { TabBar } from '../../../../../shared/ui/tab-bar/tab-bar';
import {
  TabBarId,
  TabBarItem,
} from '../../../../../shared/ui/tab-bar/tab-bar.types';
import { CoordinationService } from '../../data/coordination.service';
import { CoordinationItem } from '../../model/coordination.model';
import {
  LinkageTypeWithProfessorsItem,
  linkageTypeLabel,
} from '../../model/linkage-type.model';
import {
  ExistingConvocatoriaAssignment,
  ProfessorLoadBadgeTone,
  ProfessorLoadItem,
  isRegisteredLoadState,
  professorLoadDisplayName,
  professorLoadStatus,
} from '../../model/professor-load.model';
import {
  isOnceMesesProfessor,
  isPlantLinkage as plantLinkage,
  isSecondUniversityPeriod,
} from '../../model/professor-form.config';
import { Button } from '../../../../../shared/ui/button/button';
import { Dropdown } from '../../../../../shared/ui/dropdown/dropdown/dropdown';
import { Item } from '../../../../../shared/ui/dropdown/item/item';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { AppIconName } from '../../../../../shared/ui/icon/icons';
import { ProfessorActivitiesModal } from '../professor-activities-modal/professor-activities-modal';
import { ProfessorAddModal } from '../professor-add-modal/professor-add-modal';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { ToastService } from '../../../../../core/service/toastService';
import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';
import { forNext } from '../../../../../core/utils/for-next.function';

type BadgeTone = ProfessorLoadBadgeTone;

interface StatusBadge {
  label: string;
  badgeClass: string;
  dotClass: string;
}

interface ProfessorMenuAction {
  id: string;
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
  info: {
    badge:
      'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400',
    dot: 'bg-blue-600 dark:bg-blue-400',
  },
  purple: {
    badge:
      'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400',
    dot: 'bg-purple-600 dark:bg-purple-400',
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
    badge: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
    dot: 'bg-gray-400 dark:bg-gray-500',
  },
};

const ON_REGISTER_STATE = '0';

@Component({
  selector: 'app-linkage-type',
  imports: [
    TabBar,
    Button,
    Dropdown,
    Item,
    Icon,
    ProfessorAddModal,
    ProfessorActivitiesModal,
    NewModal,
  ],
  templateUrl: './linkage-type.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkageType {
  private readonly coordinationService = inject(CoordinationService);
  private readonly toastService = inject(ToastService);
  private inheritRequestId = 0;
  private inheritInFlightKey: string | null = null;
  private readonly inheritedForKey = signal<string | null>(null);

  readonly coordination = input.required<CoordinationItem>();
  readonly selectedLinkageTypeId = signal<TabBarId | null>(null);
  readonly isProfessorAddModalOpen = signal(false);
  readonly isSharedProfessorModalOpen = signal(false);
  readonly detailProfessor = signal<ProfessorLoadItem | null>(null);
  readonly isActivitiesModalOpen = signal(false);
  readonly activitiesProfessor = signal<ProfessorLoadItem | null>(null);
  readonly openMenuKey = signal<string | null>(null);
  readonly isDeleteModalOpen = signal(false);
  readonly professorToDelete = signal<ProfessorLoadItem | null>(null);
  readonly isDeleting = signal(false);
  readonly deleteModalMessage = computed(() => {
    const prof = this.professorToDelete();
    if (!prof) return '';
    return `¿Estás seguro de que deseas eliminar al docente "${this.professorDisplayName(prof)}"? Esta acción eliminará su registro de carga y sus actividades asignadas.`;
  });

  readonly isUnlinkModalOpen = signal(false);
  readonly professorToUnlink = signal<ProfessorLoadItem | null>(null);
  readonly isUnlinking = signal(false);
  readonly unlinkModalMessage = computed(() => {
    const prof = this.professorToUnlink();
    if (!prof) return '';
    return `¿Estás seguro de que deseas desvincular al docente "${this.professorDisplayName(prof)}"? Esta acción eliminará únicamente las actividades que tu coordinación le ha asignado.`;
  });

  readonly professorSearchTerm = signal('');

  /**
   * En el segundo periodo la herencia debe terminar antes de listar docentes.
   * En el primer periodo no hay llamada.
   */
  readonly inheritanceKey = computed(() => {
    const coordination = this.coordination();
    if (
      !isSecondUniversityPeriod(coordination.periodoUniversidad) ||
      coordination.idConvocatoria == null
    ) {
      return null;
    }

    return `${coordination.id}:${coordination.idConvocatoria}`;
  });

  readonly inheritancePending = computed(() => {
    const key = this.inheritanceKey();
    return key != null && this.inheritedForKey() !== key;
  });

  /**
   * Carga inicial: tipos + docentes en una sola petición.
   * Tras agregar/eliminar, solo se refresca el tipo afectado con list-professors.
   * En periodo 2 espera a que termine la herencia de once meses.
   */
  readonly linkageBundleResource = rxResource({
    params: () => {
      if (this.inheritancePending()) {
        return undefined;
      }

      const idConvocatoria = this.coordination().idConvocatoria;
      const idCoordinacion = this.coordination().id;
      const settledKey = this.inheritedForKey();
      if (idConvocatoria == null || idCoordinacion == null) {
        return undefined;
      }

      return { idConvocatoria, idCoordinacion, settledKey };
    },
    stream: ({ params }) =>
      this.coordinationService.listLinkageTypesWithProfessors(
        params.idConvocatoria,
        params.idCoordinacion,
      ),
    defaultValue: [] as LinkageTypeWithProfessorsItem[],
  });

  /** Mapa local idTipoVinculacion → docentes (permite patch por tipo). */
  readonly professorsByType = signal<Record<number, ProfessorLoadItem[]>>({});

  /** Mapa local idTipoVinculacion → docentes del listado, para detectar asignaciones existentes. */
  readonly allProfessorsByType = signal<Record<number, ProfessorLoadItem[]>>({});

  readonly linkageTypes = computed(() => {
    if (this.inheritancePending()) {
      return [] as LinkageTypeWithProfessorsItem[];
    }

    return this.linkageBundleResource.value();
  });

  // readonly isLoadingLinkageTypes = computed(
  //   () => this.inheritancePending() || this.linkageBundleResource.isLoading(),
  readonly existingConvocatoriaAssignments = computed<
    Record<number, ExistingConvocatoriaAssignment>
  >(() => {
    const map: Record<number, ExistingConvocatoriaAssignment> = {};
    const allByType = this.allProfessorsByType();

    forNext(this.linkageTypes(), (linkageType) => {
      const label = linkageTypeLabel(linkageType);
      const professors = allByType[linkageType.id] ?? [];

      forNext(professors, (professor) => {
        if (professor.idPersonaGeneral == null) {
          return;
        }
        if (map[professor.idPersonaGeneral]) {
          return;
        }

        map[professor.idPersonaGeneral] = {
          idTipoVinculacionConvocatoria:
            professor.idTipoVinculacionConvocatoria ??
            linkageType.idTipoVinculacionConvocatoria ??
            null,
          idCoordinacion: professor.idCoordinacion ?? null,
          linkageLabel: label,
          coordinationName:
            formatSentenceValue(professor.nombreCoordinacion) || '',
        };
      });
    });

    return map;
  });

  readonly isLoadingLinkageTypes = computed(() =>
    this.linkageBundleResource.isLoading(),
  );

  readonly professorsByLinkageType = computed(() => this.professorsByType());

  readonly isLoadingProfessors = computed(() =>
    this.linkageBundleResource.isLoading(),
  );

  readonly currentProfessors = computed(() => {
    const selectedId = this.selectedLinkageTypeId();
    if (selectedId == null) {
      return [];
    }

    return this.professorsByLinkageType()[Number(selectedId)] ?? [];
  });

  readonly selectedLinkageTypeLabel = computed(() => {
    const linkageType = this.selectedLinkageType();
    return linkageType ? linkageTypeLabel(linkageType) : '-';
  });

  readonly linkageTypeTabs = computed<TabBarItem[]>(() => {
    const professorsByType = this.professorsByLinkageType();

    return this.linkageTypes().map((item) => {
      const professors = professorsByType[item.id] ?? [];
      const verified = professors.filter(
        (professor) =>
          (professor.estadoCarga?.orden ?? '').trim() !== ON_REGISTER_STATE,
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

  readonly selectedLinkageType = computed(() => {
    const selectedId = this.selectedLinkageTypeId();
    return (
      this.linkageTypes().find((item) => item.id === selectedId) ?? null
    );
  });

  readonly isPlantLinkage = computed(() =>
    plantLinkage(this.selectedLinkageType()?.esPlanta),
  );

  readonly filteredProfessors = computed(() => {
    const professors = this.currentProfessors();
    const searchTerm = this.professorSearchTerm().trim().toLowerCase();

    if (!searchTerm) {
      return professors;
    }

    return professors.filter((professor) => {
      const searchableValues = [
        this.professorDisplayName(professor),
        professor.documentoIdentidad,
      ];

      return searchableValues.some((value) =>
        String(value ?? '').toLowerCase().includes(searchTerm),
      );
    });
  });

  constructor() {
    effect(() => {
      const key = this.inheritanceKey();
      if (
        key == null ||
        this.inheritedForKey() === key ||
        this.inheritInFlightKey === key
      ) {
        return;
      }

      const idConvocatoria = this.coordination().idConvocatoria;
      if (idConvocatoria == null) {
        return;
      }

      this.inheritInFlightKey = key;
      const requestId = ++this.inheritRequestId;
      void this.runInheritance(
        requestId,
        key,
        this.coordination().id,
        idConvocatoria,
      );
    });

    effect(() => {
      const bundle = this.linkageBundleResource.value();
      const loading = this.linkageBundleResource.isLoading();
      const idCoordinacion = this.coordination().id;

      if (loading) {
        return;
      }

      this.professorsByType.set(
        this.buildProfessorsMapFromBundle(bundle, idCoordinacion),
      );
      this.allProfessorsByType.set(
        this.buildAllProfessorsMapFromBundle(bundle),
      );
    });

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

  onProfessorSearchChange(value: string): void {
    this.professorSearchTerm.set(value);
  }

  onLinkageTypeChange(linkageTypeId: TabBarId | null): void {
    this.selectedLinkageTypeId.set(linkageTypeId);
    this.professorSearchTerm.set('');
    this.closeProfessorMenu();
  }

  onProfessorAddModalOpen(): void {
    if (this.inheritancePending()) {
      return;
    }

    this.detailProfessor.set(null);
    this.isProfessorAddModalOpen.set(true);
  }

  onSharedProfessorModalOpen(): void {
    if (this.inheritancePending()) {
      return;
    }

    this.isSharedProfessorModalOpen.set(true);
  }

  closeSharedProfessorModal(): void {
    this.isSharedProfessorModalOpen.set(false);
  }

  onSelectSharedProfessor(professor: ProfessorLoadItem): void {
    this.isSharedProfessorModalOpen.set(false);
    this.activitiesProfessor.set(professor);
    this.isActivitiesModalOpen.set(true);
  }

  closeProfessorAddModal(): void {
    const viewingDetail = this.detailProfessor() != null;
    this.isProfessorAddModalOpen.set(false);
    this.detailProfessor.set(null);

    if (!viewingDetail) {
      void this.refreshSelectedLinkageProfessors();
    }
  }

  professorMenuKey(professor: ProfessorLoadItem): string {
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

  resolveProfessorActions(professor?: ProfessorLoadItem): ProfessorMenuAction[] {
    const actions: ProfessorMenuAction[] = [];
    const isShared =
      professor != null && professor.idCoordinacion !== this.coordination().id;
    const isEditable = isRegisteredLoadState(professor?.estadoCarga);

    if (!this.isPlantLinkage() && !isShared) {
      actions.push({
        id: 'detalle',
        label: 'Ver detalle',
        icon: 'userCircle',
      });
    }

    actions.push({
      id: 'actividades',
      label: isEditable ? 'Gestionar actividades' : 'Ver actividades',
      icon: isEditable ? 'pencil' : 'eye',
    });

    if (isEditable) {
      if (!isShared) {
        actions.push({
          id: 'eliminar',
          label: 'Eliminar',
          icon: 'delete',
          className: 'text-error-600 dark:text-error-400',
        });
      } else {
        actions.push({
          id: 'desvincular',
          label: 'Desvincular',
          icon: 'delete',
          className: 'text-error-600 dark:text-error-400',
        });
      }
    }

    return actions;
  }

  onProfessorMenuAction(actionId: string, professor: ProfessorLoadItem): void {
    this.closeProfessorMenu();

    if (actionId === 'detalle') {
      this.detailProfessor.set(professor);
      this.isProfessorAddModalOpen.set(true);
      return;
    }

    if (actionId === 'eliminar') {
      this.professorToDelete.set(professor);
      this.isDeleteModalOpen.set(true);
      return;
    }

    if (actionId === 'desvincular') {
      this.professorToUnlink.set(professor);
      this.isUnlinkModalOpen.set(true);
      return;
    }

    if (actionId !== 'actividades') {
      return;
    }

    this.activitiesProfessor.set(professor);
    this.isActivitiesModalOpen.set(true);
  }

  closeDeleteModal(): void {
    if (this.isDeleting()) return;
    this.isDeleteModalOpen.set(false);
    this.professorToDelete.set(null);
  }

  confirmDelete(): void {
    const prof = this.professorToDelete();
    if (!prof?.idCargaDocente) return;
    this.isDeleting.set(true);
    this.coordinationService
      .deleteProfessorLoad(prof.idCargaDocente, this.coordination().id)
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.closeDeleteModal();
          void this.refreshSelectedLinkageProfessors();
        },
        error: (_err) => {
          this.isDeleting.set(false);
        },
      });
  }

  closeUnlinkModal(): void {
    if (this.isUnlinking()) return;
    this.isUnlinkModalOpen.set(false);
    this.professorToUnlink.set(null);
  }

  confirmUnlink(): void {
    const prof = this.professorToUnlink();
    if (!prof?.idCargaDocente) return;
    this.isUnlinking.set(true);
    this.coordinationService
      .unlinkSharedProfessor(prof.idCargaDocente, this.coordination().id)
      .subscribe({
        next: () => {
          this.isUnlinking.set(false);
          this.closeUnlinkModal();
          void this.refreshSelectedLinkageProfessors();
        },
        error: (err) => {
          this.isUnlinking.set(false);
        },
      });
  }

  closeActivitiesModal(): void {
    this.isActivitiesModalOpen.set(false);
    this.activitiesProfessor.set(null);
    void this.refreshSelectedLinkageProfessors();
  }

  onLoadStateChanged(): void {
    void this.refreshSelectedLinkageProfessors();
  }

  professorDisplayName(professor: ProfessorLoadItem): string {
    return professorLoadDisplayName(professor);
  }

  isExternalProfessor(professor: ProfessorLoadItem): boolean {
    return (
      professor.idCoordinacion != null &&
      Number(professor.idCoordinacion) !== Number(this.coordination().id)
    );
  }

  professorCardClass(professor: ProfessorLoadItem): string {
    if (this.isExternalProfessor(professor)) {
      return 'flex items-start justify-between gap-2 rounded-xl border border-blue-200/80 border-l-4 border-l-blue-500 bg-blue-50/30 px-3 py-2.5 transition hover:border-blue-300 hover:shadow-theme-xs dark:border-blue-500/20 dark:border-l-blue-400 dark:bg-blue-500/10 dark:hover:border-blue-500/30';
    }

    return 'flex items-start justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5 transition hover:border-gray-300 hover:shadow-theme-xs dark:border-white/5 dark:bg-white/3 dark:hover:border-white/10';
  }

  externalCoordinationLabel(professor: ProfessorLoadItem): string | null {
    if (!this.isExternalProfessor(professor)) {
      return null;
    }

    return formatSentenceValue(professor.nombreCoordinacion) || 'Otra coordinación';
  }

  professorStatusBadge(professor: ProfessorLoadItem): StatusBadge | null {
    const status = professorLoadStatus(professor.estadoCarga);
    if (!status) {
      return null;
    }

    return this.buildStatusBadge(status.label, status.tone);
  }

  sharedCoordinationBadge(professor: ProfessorLoadItem): StatusBadge | null {
    if (professor.idCoordinacion !== this.coordination().id) {
      return null;
    }

    const currentIdStr = String(this.coordination().id);
    const detailsIds = (professor.idsCoordinacionesDetalle ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const isSharedWithOther = detailsIds.some((id) => id !== currentIdStr);
    if (!isSharedWithOther) {
      return null;
    }

    return this.buildStatusBadge('Carga compartida', 'purple');
  }

  activitiesStatusBadge(professor: ProfessorLoadItem): StatusBadge | null {
    if (professor.tieneActividades !== 1) {
      return null;
    }

    return this.buildStatusBadge('Con actividades', 'success');
  }

  onceMesesBadge(professor: ProfessorLoadItem): StatusBadge | null {
    if (!isOnceMesesProfessor(professor.onceMeses)) {
      return null;
    }

    return this.buildStatusBadge('11 meses', 'info');
  }

  /**
   * Refresca solo los docentes del tipo de vinculación seleccionado
   * vía GET list-professors (sin recargar toda la tarjeta).
   */
  private async refreshSelectedLinkageProfessors(): Promise<void> {
    if (this.inheritancePending()) {
      return;
    }

    const linkageType = this.selectedLinkageType();
    const idTipoVinculacionConvocatoria =
      linkageType?.idTipoVinculacionConvocatoria;

    if (linkageType == null || idTipoVinculacionConvocatoria == null) {
      return;
    }

    const idCoordinacion = this.coordination().id;

    try {
      const professors = await firstValueFrom(
        this.coordinationService.listProfessors(idTipoVinculacionConvocatoria),
      );
      const allProfessors = professors ?? [];
      const filtered = this.filterProfessorsForCoordination(
        allProfessors,
        idCoordinacion,
      );

      this.allProfessorsByType.update((current) => ({
        ...current,
        [linkageType.id]: allProfessors,
      }));
      this.professorsByType.update((current) => ({
        ...current,
        [linkageType.id]: filtered,
      }));
    } catch (error) {
      console.error(
        'Error al refrescar docentes del tipo de vinculación:',
        error,
      );
    }
  }

  private async runInheritance(
    requestId: number,
    key: string,
    idCoordinacion: number,
    idConvocatoria: number,
  ): Promise<void> {
    try {
      await firstValueFrom(
        this.coordinationService.inheritOnceMesesProfessors(
          idCoordinacion,
          idConvocatoria,
        ),
      );
    } catch (error) {
      console.error('Error al heredar docentes de once meses:', error);
    } finally {
      if (this.inheritInFlightKey === key) {
        this.inheritInFlightKey = null;
      }

      if (requestId === this.inheritRequestId) {
        this.inheritedForKey.set(key);
      }
    }
  }

  private buildProfessorsMapFromBundle(
    bundle: LinkageTypeWithProfessorsItem[],
    idCoordinacion: number,
  ): Record<number, ProfessorLoadItem[]> {
    const map: Record<number, ProfessorLoadItem[]> = {};

    forNext(bundle, (item) => {
      map[item.id] = this.filterProfessorsForCoordination(
        item.docentes ?? [],
        idCoordinacion,
      );
    });

    return map;
  }

  private buildAllProfessorsMapFromBundle(
    bundle: LinkageTypeWithProfessorsItem[],
  ): Record<number, ProfessorLoadItem[]> {
    const map: Record<number, ProfessorLoadItem[]> = {};

    forNext(bundle, (item) => {
      map[item.id] = item.docentes ?? [];
    });

    return map;
  }

  private filterProfessorsForCoordination(
    professors: ProfessorLoadItem[],
    idCoordinacion: number,
  ): ProfessorLoadItem[] {
    const filtered: ProfessorLoadItem[] = [];

    forNext(professors, (professor) => {
      if (
        professor.idCoordinacion === idCoordinacion ||
        this.isCoordinacionInDetalles(
          professor.idsCoordinacionesDetalle,
          idCoordinacion,
        )
      ) {
        filtered.push(professor);
      }
    });

    return filtered;
  }

  private isCoordinacionInDetalles(
    idsCoordinacionesDetalle: string | null | undefined,
    idCoordinacion: number,
  ): boolean {
    if (!idsCoordinacionesDetalle) {
      return false;
    }
    const target = String(idCoordinacion);
    return idsCoordinacionesDetalle
      .split(',')
      .some((id) => id.trim() === target);
  }

  private buildStatusBadge(label: string, tone: BadgeTone): StatusBadge {
    const palette = BADGE_TONES[tone];

    return {
      label,
      badgeClass: `${BADGE_BASE} ${palette.badge}`,
      dotClass: `${DOT_BASE} ${palette.dot}`,
    };
  }
}
