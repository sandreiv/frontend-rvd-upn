import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { Icon } from '../../../../../../../shared/ui/icon/icon';
import { AppIconName } from '../../../../../../../shared/ui/icon/icons';
import { formatCurrencyValue } from '../../../../../../../shared/utils/currency.util';
import { formatLoadHours } from '../../../../../professor-preload/model/coordination-load-total.model';
import { CoordinationVerificationSummary } from '../../../../../professor-preload/model/coordination.model';

type ExecutiveKpiTone = 'warning' | 'brand' | 'neutral' | 'success';

interface ExecutiveKpiCard {
  id: string;
  label: string;
  value: string;
  helper: string;
  icon: AppIconName;
  tone: ExecutiveKpiTone;
}

const LOADING_PLACEHOLDER = '...';
const EMPTY_METRIC_PLACEHOLDER = '-';

const CARD_TONE_CLASSES: Record<
  ExecutiveKpiTone,
  { container: string; iconWrap: string; value: string }
> = {
  warning: {
    container:
      'border-warning-200/80 bg-warning-50/40 dark:border-warning-500/25 dark:bg-warning-500/10',
    iconWrap:
      'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-300',
    value: 'text-warning-700 dark:text-warning-300',
  },
  brand: {
    container:
      'border-gray-200 bg-white dark:border-white/5 dark:bg-white/3',
    iconWrap:
      'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
    value: 'text-gray-900 dark:text-white/90',
  },
  neutral: {
    container:
      'border-gray-200 bg-white dark:border-white/5 dark:bg-white/3',
    iconWrap:
      'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300',
    value: 'text-gray-900 dark:text-white/90',
  },
  success: {
    container:
      'border-success-200/80 bg-success-50/40 dark:border-success-500/25 dark:bg-success-500/10',
    iconWrap:
      'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-300',
    value: 'text-success-700 dark:text-success-300',
  },
};

@Component({
  selector: 'app-executive-summary-bar',
  imports: [Icon],
  templateUrl: './executive-summary-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExecutiveSummaryBar {
  readonly summary = input.required<CoordinationVerificationSummary>();
  readonly isLoading = input(false);

  readonly cards = computed<ExecutiveKpiCard[]>(() => {
    const data = this.summary();
    const loading = this.isLoading();
    const hasPending = data.docentesPendientes > 0;

    return [
      {
        id: 'pending',
        label: 'Por aprobar',
        value: loading ? LOADING_PLACEHOLDER : String(data.docentesPendientes),
        helper: this.resolvePendingHelper(data.docentesPendientes, loading),
        icon: 'bell',
        tone: hasPending ? 'warning' : 'neutral',
      },
      {
        id: 'professors',
        label: 'Total docentes',
        value: loading ? LOADING_PLACEHOLDER : String(data.totalDocentes),
        helper: 'En la convocatoria',
        icon: 'user',
        tone: 'brand',
      },
      {
        id: 'hours',
        label: 'Total horas',
        value: loading
          ? LOADING_PLACEHOLDER
          : data.totalHoras > 0
            ? formatLoadHours(data.totalHoras)
            : EMPTY_METRIC_PLACEHOLDER,
        helper: 'Horas asignadas',
        icon: 'clock',
        tone: 'neutral',
      },
      {
        id: 'budget',
        label: 'Presupuesto total',
        value: loading
          ? LOADING_PLACEHOLDER
          : data.totalCarga > 0
            ? formatCurrencyValue(data.totalCarga)
            : EMPTY_METRIC_PLACEHOLDER,
        helper: 'Valor total de carga',
        icon: 'briefcase',
        tone: data.totalCarga > 0 ? 'success' : 'neutral',
      },
    ];
  });

  containerClass(tone: ExecutiveKpiTone): string {
    return `flex items-center gap-3 rounded-xl border px-4 py-3 transition ${CARD_TONE_CLASSES[tone].container}`;
  }

  iconWrapClass(tone: ExecutiveKpiTone): string {
    return `inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${CARD_TONE_CLASSES[tone].iconWrap}`;
  }

  valueClass(tone: ExecutiveKpiTone): string {
    return `truncate text-base font-semibold tabular-nums leading-tight ${CARD_TONE_CLASSES[tone].value}`;
  }

  private resolvePendingHelper(count: number, loading: boolean): string {
    if (loading) {
      return 'Calculando...';
    }
    if (count === 0) {
      return 'Al día';
    }
    return count === 1 ? 'Docente pendiente' : 'Docentes pendientes';
  }
}
