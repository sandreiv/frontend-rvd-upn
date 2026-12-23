import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  inject,
  signal,
  output,
  effect,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Modal } from '../../../../../shared/ui/modal/modal';

import {
  ActivityHourDetail,
  SummaryDetailColumnDef,
  summaryActivitySections,
  summaryDetailValue,
  summaryHours,
  summaryMoney,
  summaryPercent,
} from '../../../dean-verification/model/professor-load-summary.model';
import { ResolutionsService } from '../../data/resolutions.service';
import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';

@Component({
  selector: 'app-resolutions-professor-summary-modal',
  imports: [Modal, Icon, CollapsibleSection],
  templateUrl: './resolutions-professor-summary-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsProfessorSummaryModal {
  private readonly resolutionsService = inject(ResolutionsService);

  readonly isOpen = input(false);
  readonly idCargaDocente = input<number | null>(null);

  readonly professorName = input('');
  readonly linkageLabel = input('');
  readonly coordinationLabel = input('');
  readonly convocatoriaLabel = input('');
  readonly periodLabel = input('');

  readonly contractExpanded = signal(false);
  readonly activitiesExpanded = signal(false);
  readonly costCentersExpanded = signal(false);

  readonly close = output<void>();

  readonly money = summaryMoney;
  readonly percent = summaryPercent;
  readonly hours = summaryHours;
  readonly detailText = summaryDetailValue;
  readonly sentence = formatSentenceValue;

  readonly summaryResource = rxResource({
    params: () => {
      if (!this.isOpen()) {
        return undefined;
      }

      const idCargaDocente = this.idCargaDocente();

      return idCargaDocente == null ? undefined : { idCargaDocente };
    },
    stream: ({ params }) =>
      this.resolutionsService.getProfessorLoadSummary(
        params.idCargaDocente,
      ),
  });

  readonly summary = computed(() => this.summaryResource.value());

  readonly isLoading = computed(() => this.summaryResource.isLoading());

  readonly contract = computed(
    () => this.summary()?.valorContratacion ?? null,
  );

  readonly activitySections = computed(() =>
    summaryActivitySections(this.summary()?.horasActividades),
  );

  readonly costCenters = computed(
    () => this.summary()?.centrosCosto ?? [],
  );

  readonly linkageText = computed(
    () => this.linkageLabel().trim() || '-',
  );

  readonly coordinationText = computed(
    () => this.coordinationLabel().trim() || '-',
  );

  readonly convocatoriaText = computed(
    () => this.convocatoriaLabel().trim() || '-',
  );

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        return;
      }

      this.contractExpanded.set(false);
      this.activitiesExpanded.set(false);
      this.costCentersExpanded.set(false);
    });
  }

  trackDetail(detail: ActivityHourDetail, index: number): string {
    return `${index}-${detail.materia ?? ''}-${detail.grupo ?? ''}`;
  }

  cellClass(column: SummaryDetailColumnDef): string {
    const tone =
      column.id === 'materia'
        ? 'font-semibold text-gray-900 dark:text-white/90'
        : 'text-gray-600 dark:text-gray-300';

    const align = column.align === 'center' ? 'text-center' : '';

    return `break-words px-1.5 py-2 ${tone} ${align}`;
  }
}