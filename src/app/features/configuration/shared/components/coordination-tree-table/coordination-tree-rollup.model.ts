import { formatCurrencyValue } from '../../../../../shared/utils/currency.util';
import { formatLoadHours } from '../../../professor-preload/model/coordination-load-total.model';
import {
  CoordinationItem,
  CoordinationVerificationSummary,
  EMPTY_COORDINATION_VERIFICATION_SUMMARY,
} from '../../../professor-preload/model/coordination.model';

const DECIMAL_PRECISION_FACTOR = 100;
const EMPTY_METRIC_PLACEHOLDER = '-';
const ZERO_COUNT_LABEL = '0';

const PENDING_ACTIVE_BADGE_CLASS =
  'inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-warning-700 ring-1 ring-inset ring-warning-200 dark:bg-warning-500/15 dark:text-warning-300 dark:ring-warning-500/30';
const PENDING_ACTIVE_DOT_CLASS =
  'size-1.5 rounded-full bg-warning-500 dark:bg-warning-400';
const TOTAL_PROFESSORS_ACTIVE_BADGE_CLASS =
  'inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-brand-700 ring-1 ring-inset ring-brand-200/80 dark:bg-brand-500/15 dark:text-brand-300 dark:ring-brand-500/30';
const HOURS_ACTIVE_BADGE_CLASS =
  'inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-gray-700 ring-1 ring-inset ring-gray-200 dark:bg-white/10 dark:text-gray-200 dark:ring-white/10';
const LOAD_TOTAL_ACTIVE_BADGE_CLASS =
  'inline-flex items-center rounded-full bg-success-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-success-700 ring-1 ring-inset ring-success-200/80 dark:bg-success-500/15 dark:text-success-300 dark:ring-success-500/30';
const NEUTRAL_ZERO_BADGE_CLASS =
  'inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-gray-500 dark:bg-gray-800 dark:text-gray-400';
const MUTED_PLACEHOLDER_CLASS =
  'text-xs font-medium text-gray-400 dark:text-gray-500';

function roundMetric(value: number): number {
  return Math.round(value * DECIMAL_PRECISION_FACTOR) / DECIMAL_PRECISION_FACTOR;
}

export function buildCoordinationRollupMap(
  coordinations: readonly CoordinationItem[],
): Map<number, CoordinationVerificationSummary> {
  const byId = new Map<number, CoordinationItem>();
  const childrenByParentId = new Map<number, number[]>();

  for (const coordination of coordinations) {
    byId.set(coordination.id, coordination);
  }

  for (const coordination of coordinations) {
    const parentId = coordination.idCoordinacionPadre;
    if (
      parentId == null ||
      parentId === coordination.id ||
      !byId.has(parentId)
    ) {
      continue;
    }

    const siblings = childrenByParentId.get(parentId) ?? [];
    siblings.push(coordination.id);
    childrenByParentId.set(parentId, siblings);
  }

  const cache = new Map<number, CoordinationVerificationSummary>();

  const computeSubtreeSummary = (
    coordinationId: number,
    visiting: Set<number>,
  ): CoordinationVerificationSummary => {
    const cached = cache.get(coordinationId);
    if (cached) {
      return cached;
    }

    if (visiting.has(coordinationId)) {
      return EMPTY_COORDINATION_VERIFICATION_SUMMARY;
    }

    visiting.add(coordinationId);

    const direct =
      byId.get(coordinationId)?.resumenVerificacion ??
      EMPTY_COORDINATION_VERIFICATION_SUMMARY;

    let docentesPendientes = direct.docentesPendientes;
    let totalDocentes = direct.totalDocentes;
    let totalHoras = direct.totalHoras;
    let totalCarga = direct.totalCarga;

    for (const childId of childrenByParentId.get(coordinationId) ?? []) {
      const childSummary = computeSubtreeSummary(childId, visiting);
      docentesPendientes += childSummary.docentesPendientes;
      totalDocentes += childSummary.totalDocentes;
      totalHoras += childSummary.totalHoras;
      totalCarga += childSummary.totalCarga;
    }

    visiting.delete(coordinationId);

    const summary: CoordinationVerificationSummary = {
      docentesPendientes,
      totalDocentes,
      totalHoras: roundMetric(totalHoras),
      totalCarga: roundMetric(totalCarga),
    };
    cache.set(coordinationId, summary);
    return summary;
  };

  for (const coordination of coordinations) {
    computeSubtreeSummary(coordination.id, new Set<number>());
  }

  return cache;
}

export function summarizeGlobalCoordinations(
  coordinations: readonly CoordinationItem[],
): CoordinationVerificationSummary {
  const seenIds = new Set<number>();
  let docentesPendientes = 0;
  let totalDocentes = 0;
  let totalHoras = 0;
  let totalCarga = 0;

  for (const coordination of coordinations) {
    if (seenIds.has(coordination.id)) {
      continue;
    }
    seenIds.add(coordination.id);

    const summary =
      coordination.resumenVerificacion ??
      EMPTY_COORDINATION_VERIFICATION_SUMMARY;
    docentesPendientes += summary.docentesPendientes;
    totalDocentes += summary.totalDocentes;
    totalHoras += summary.totalHoras;
    totalCarga += summary.totalCarga;
  }

  return {
    docentesPendientes,
    totalDocentes,
    totalHoras: roundMetric(totalHoras),
    totalCarga: roundMetric(totalCarga),
  };
}

export function filterCoordinationsWithPending(
  coordinations: readonly CoordinationItem[],
  rollupMap: ReadonlyMap<number, CoordinationVerificationSummary>,
): CoordinationItem[] {
  return coordinations.filter(
    (coordination) =>
      (rollupMap.get(coordination.id)?.docentesPendientes ??
        coordination.resumenVerificacion?.docentesPendientes ??
        0) > 0,
  );
}

export function renderPendingProfessorsBadge(count: number): string {
  if (count > 0) {
    return `<span class="${PENDING_ACTIVE_BADGE_CLASS}"><span class="${PENDING_ACTIVE_DOT_CLASS}"></span>${count}</span>`;
  }

  return `<span class="${NEUTRAL_ZERO_BADGE_CLASS}">${ZERO_COUNT_LABEL}</span>`;
}

export function renderTotalProfessorsBadge(count: number): string {
  if (count > 0) {
    return `<span class="${TOTAL_PROFESSORS_ACTIVE_BADGE_CLASS}">${count}</span>`;
  }

  return `<span class="${NEUTRAL_ZERO_BADGE_CLASS}">${ZERO_COUNT_LABEL}</span>`;
}

export function renderTotalHoursBadge(hours: number): string {
  if (hours > 0) {
    return `<span class="${HOURS_ACTIVE_BADGE_CLASS}">${formatLoadHours(hours)}</span>`;
  }

  return `<span class="${MUTED_PLACEHOLDER_CLASS}">${EMPTY_METRIC_PLACEHOLDER}</span>`;
}

export function renderTotalLoadBadge(amount: number): string {
  if (amount > 0) {
    return `<span class="${LOAD_TOTAL_ACTIVE_BADGE_CLASS}">${formatCurrencyValue(amount)}</span>`;
  }

  return `<span class="${MUTED_PLACEHOLDER_CLASS}">${EMPTY_METRIC_PLACEHOLDER}</span>`;
}
