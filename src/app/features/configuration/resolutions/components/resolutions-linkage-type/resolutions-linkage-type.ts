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
  ResolutionLinkageTypeWithProfessorsItem,
  ResolutionProfessorLoadItem,
} from '../../model/resolutions.model';

import {
  linkageTypeLabel,
} from '../../../professor-preload/model/linkage-type.model';

import {
  ProfessorLoadBadgeTone,
  professorLoadDisplayName,
  professorLoadStatus,
} from '../../../professor-preload/model/professor-load.model';

import { isOnceMesesProfessor } from '../../../professor-preload/model/professor-form.config';

import { ResolutionsService } from '../../data/resolutions.service';

type BadgeTone = ProfessorLoadBadgeTone;

type ResolutionFilter = 'CON_RESOLUCION' | 'SIN_RESOLUCION';

interface StatusBadge {
  label: string;
  badgeClass: string;
  dotClass: string;
}

interface ProfessorMenuAction {
  id: string;
  label: string;
  icon: 'userCircle';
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
  imports: [TabBar, Icon],
  templateUrl: './resolutions-linkage-type.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsLinkageType {
  private readonly resolutionsService = inject(ResolutionsService);

  readonly coordination = input.required<CoordinationItem>();

  readonly selectedLinkageTypeId = signal<TabBarId | null>(null);

  readonly openMenuKey = signal<string | null>(null);

  readonly professorSearchTerm = signal('');

  readonly resolutionFilter = signal<ResolutionFilter>('CON_RESOLUCION');

  readonly professorMenuActions: ProfessorMenuAction[] = [
    {
      id: 'resumen',
      label: 'Resumen del docente',
      icon: 'userCircle',
    },
  ];

  readonly linkageBundleResource = rxResource({
    params: () => {
      const coordination = this.coordination();

      if (
        coordination.idConvocatoria == null ||
        coordination.id == null
      ) {
        return undefined;
      }

      return {
        idConvocatoria: coordination.idConvocatoria,
        idCoordinacion: coordination.id,
      };
    },
    stream: ({ params }) =>
      this.resolutionsService.listLinkageTypesWithProfessors(
        params.idConvocatoria,
        params.idCoordinacion,
      ),
    defaultValue: [] as ResolutionLinkageTypeWithProfessorsItem[],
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

  readonly currentProfessors = computed(() => {
    const selectedId = this.selectedLinkageTypeId();

    if (selectedId == null) {
      return [];
    }

    return this.professorsByLinkageType()[Number(selectedId)] ?? [];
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
      const hasResolution = !!professor.numeroResolucion?.trim();

      const matchesResolution =
        filter === 'CON_RESOLUCION'
          ? hasResolution
          : !hasResolution;

      const matchesSearch =
        !searchTerm ||
        [
          this.professorDisplayName(professor),
          professor.documentoIdentidad,
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(searchTerm),
        );

      return matchesResolution && matchesSearch;
    });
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

  onLinkageTypeChange(linkageTypeId: TabBarId | null): void {
    this.selectedLinkageTypeId.set(linkageTypeId);
    this.professorSearchTerm.set('');
    this.closeProfessorMenu();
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

  professorDisplayName(professor: ResolutionProfessorLoadItem): string {
    return professorLoadDisplayName(professor);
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
}