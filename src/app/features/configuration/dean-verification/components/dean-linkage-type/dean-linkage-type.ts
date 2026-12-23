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
import { AppIconName } from '../../../../../shared/ui/icon/icons';
import { forNext } from '../../../../../core/utils/for-next.function';
import { ProfessorSummaryModal } from '../professor-summary-modal/professor-summary-modal';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import { DeanVerificationService } from '../../data/dean-verification.service';
import { VERIFICATION_API } from '../../../shared/verification-api.token';
import {
  LinkageTypeWithProfessorsItem,
  linkageTypeLabel,
} from '../../../professor-preload/model/linkage-type.model';
import {
  ProfessorLoadBadgeTone,
  ProfessorLoadItem,
  professorLoadDisplayName,
  professorLoadStatus,
} from '../../../professor-preload/model/professor-load.model';
import { isOnceMesesProfessor } from '../../../professor-preload/model/professor-form.config';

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

  info: {
    badge: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/30',
    dot: 'bg-blue-500',
  },

  purple: {
    badge: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/30',
    dot: 'bg-purple-500',
  },

};

const ON_REGISTER_STATE = '0';

@Component({
  selector: 'app-dean-linkage-type',
  imports: [TabBar, Dropdown, Item, Icon, ProfessorSummaryModal],
  templateUrl: './dean-linkage-type.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeanLinkageType {
  private readonly verificationApi =
    inject(VERIFICATION_API, { optional: true }) ??
    inject(DeanVerificationService);

  readonly coordination = input.required<CoordinationItem>();
  readonly selectedLinkageTypeId = signal<TabBarId | null>(null);
  readonly openMenuKey = signal<string | null>(null);

  readonly isSummaryModalOpen = signal(false);
  readonly summaryProfessor = signal<ProfessorLoadItem | null>(null);

  readonly professorMenuActions: ProfessorMenuAction[] = [
    {
      id: 'resumen',
      label: 'Resúmen del docente',
      icon: 'userCircle',
    },
  ];

  readonly linkageBundleResource = rxResource({
    params: () => {
      const idConvocatoria = this.coordination().idConvocatoria;
      if (idConvocatoria == null) {
        return undefined;
      }

      return { idConvocatoria };
    },
    stream: ({ params }) =>
      this.verificationApi.listLinkageTypesWithProfessors(
        params.idConvocatoria,
      ),
    defaultValue: [] as LinkageTypeWithProfessorsItem[],
  });

  readonly linkageTypes = computed(() => this.linkageBundleResource.value());

  readonly isLoadingLinkageTypes = computed(() =>
    this.linkageBundleResource.isLoading(),
  );

  readonly professorsByLinkageType = computed(() =>
    this.buildProfessorsMap(
      this.linkageTypes(),
      this.coordination().id,
    ),
  );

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
    const selectedId = this.selectedLinkageTypeId();
    const linkageType =
      this.linkageTypes().find((item) => item.id === selectedId) ?? null;
    return linkageType ? linkageTypeLabel(linkageType) : '-';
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
    this.closeProfessorMenu();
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

  onProfessorMenuAction(actionId: string, professor: ProfessorLoadItem): void {
    this.closeProfessorMenu();

    if (actionId !== 'resumen') {
      return;
    }

    this.summaryProfessor.set(professor);
    this.isSummaryModalOpen.set(true);
  }

  closeSummaryModal(): void {
    this.isSummaryModalOpen.set(false);
    this.summaryProfessor.set(null);
  }

  onLoadStateChanged(): void {
    this.linkageBundleResource.reload();
  }

  professorDisplayName(professor: ProfessorLoadItem): string {
    return professorLoadDisplayName(professor);
  }

  professorStatusBadge(professor: ProfessorLoadItem): StatusBadge | null {
    const status = professorLoadStatus(professor.estadoCarga);
    if (!status) {
      return null;
    }

    return this.buildStatusBadge(status.label, status.tone);
  }

  activitiesStatusBadge(professor: ProfessorLoadItem): StatusBadge | null {
    if (professor.tieneActividades !== 1) {
      return null;
    }

    return this.buildStatusBadge('Con actividades', 'brand');
  }

  onceMesesBadge(professor: ProfessorLoadItem): StatusBadge | null {
    if (!isOnceMesesProfessor(professor.onceMeses)) {
      return null;
    }

    return this.buildStatusBadge('11 meses', 'info');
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

  private buildStatusBadge(label: string, tone: BadgeTone): StatusBadge {
    const palette = BADGE_TONES[tone];

    return {
      label,
      badgeClass: `${BADGE_BASE} ${palette.badge}`,
      dotClass: `${DOT_BASE} ${palette.dot}`,
    };
  }
}
