import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';
import {
  LinkageTypeItem,
  linkageHoursLimit,
  linkageHoursMin,
} from '../../../professor-preload/model/linkage-type.model';
import {
  ProfessorActivityBlockHours,
  ProfessorLoadBadgeTone,
  ProfessorLoadItem,
  ProfessorLoadState,
} from '../../../professor-preload/model/professor-load.model';
import {
  summaryHours,
  summaryMoney,
} from '../../../dean-verification/model/professor-load-summary.model';

export interface VerificationStatusBadge {
  label: string;
  badgeClass: string;
  dotClass: string;
}

export interface ProfessorActivityBlockBadge {
  key: string;
  label: string;
  hoursLabel: string;
}

export interface ProfessorCardHoursInfo {
  valueLabel: string;
  rangeLabel: string | null;
  isOutOfRange: boolean;
}

export const EMPTY_PLACEHOLDER = '-';
export const PLANT_CONTRACT_LABEL = 'Planta';
export const HOURS_UNIT_SUFFIX = 'h';
export const WEEKS_UNIT_SUFFIX = 'sem';
export const POINTS_UNIT_SUFFIX = 'pts';

const PLANT_FLAG_VALUE = 1;
const HAS_ACTIVITIES_VALUE = 1;
const DECIMAL_PRECISION_FACTOR = 100;
const BADGE_BASE_CLASS =
  'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium';
const DOT_BASE_CLASS = 'size-1.5 rounded-full';

const BADGE_TONES: Record<
  ProfessorLoadBadgeTone,
  { badge: string; dot: string }
> = {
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

export function buildVerificationBadge(
  label: string,
  tone: ProfessorLoadBadgeTone,
): VerificationStatusBadge {
  const palette = BADGE_TONES[tone];
  return {
    label,
    badgeClass: `${BADGE_BASE_CLASS} ${palette.badge}`,
    dotClass: `${DOT_BASE_CLASS} ${palette.dot}`,
  };
}

export function resolveProfessorCurrentStateId(
  professor: ProfessorLoadItem,
): number | null {
  return professor.idEstado ?? professor.estadoCarga?.id ?? null;
}

export function hasProfessorActivities(professor: ProfessorLoadItem): boolean {
  return professor.tieneActividades === HAS_ACTIVITIES_VALUE;
}

export function professorCategorySubtitle(
  professor: ProfessorLoadItem,
): string | null {
  const rawCategory =
    professor.categoriaCatedratico?.trim() ||
    professor.categoriaEscalafon?.trim() ||
    '';
  const category = rawCategory ? formatSentenceValue(rawCategory) : '';
  const points = professor.puntos?.trim() ?? '';

  if (category && points) {
    return `${category} · ${points} ${POINTS_UNIT_SUFFIX}`;
  }

  if (category) {
    return category;
  }

  if (points) {
    return `${points} ${POINTS_UNIT_SUFFIX}`;
  }

  return null;
}

export function resolveProfessorHoursInfo(
  professor: ProfessorLoadItem,
  linkageType: LinkageTypeItem | null,
): ProfessorCardHoursInfo {
  const numericHours = resolveAssignedHoursNumber(professor);
  const minHours = linkageHoursMin(linkageType);
  const maxHours = linkageHoursLimit(linkageType);

  const valueLabel =
    numericHours != null
      ? `${summaryHours(numericHours)} ${HOURS_UNIT_SUFFIX}`
      : EMPTY_PLACEHOLDER;

  let rangeLabel: string | null = null;
  if (minHours != null && maxHours != null) {
    rangeLabel =
      minHours === maxHours
        ? `${summaryHours(maxHours)} ${HOURS_UNIT_SUFFIX}`
        : `${summaryHours(minHours)}–${summaryHours(maxHours)} ${HOURS_UNIT_SUFFIX}`;
  } else if (maxHours != null) {
    rangeLabel = `Máx. ${summaryHours(maxHours)} ${HOURS_UNIT_SUFFIX}`;
  } else if (minHours != null) {
    rangeLabel = `Mín. ${summaryHours(minHours)} ${HOURS_UNIT_SUFFIX}`;
  }

  const isOutOfRange =
    numericHours != null &&
    ((minHours != null && numericHours < minHours) ||
      (maxHours != null && numericHours > maxHours));

  return {
    valueLabel,
    rangeLabel,
    isOutOfRange,
  };
}

export function resolveProfessorContractLabel(
  professor: ProfessorLoadItem,
  linkageType: LinkageTypeItem | null,
): string {
  if (linkageType?.esPlanta === PLANT_FLAG_VALUE) {
    return PLANT_CONTRACT_LABEL;
  }

  return summaryMoney(professor.totalContrato);
}

export function resolveProfessorDateRangeLabel(
  professor: ProfessorLoadItem,
): string | null {
  const start = formatIsoDateShort(professor.cargaFechaInicio);
  const end = formatIsoDateShort(professor.cargaFechaFin);
  const weeks = professor.semanas?.trim() ?? '';

  const range =
    start && end ? `${start} – ${end}` : start || end || '';

  if (range && weeks) {
    return `${range} · ${weeks} ${WEEKS_UNIT_SUFFIX}`;
  }

  if (range) {
    return range;
  }

  if (weeks) {
    return `${weeks} ${WEEKS_UNIT_SUFFIX}`;
  }

  return null;
}

export function mapActivityBlockBadges(
  blocks: ProfessorActivityBlockHours[] | null | undefined,
): ProfessorActivityBlockBadge[] {
  if (!blocks?.length) {
    return [];
  }

  return blocks
    .filter((block) => block.horas != null && block.horas > 0)
    .map((block, index) => ({
      key: `${block.idTipoActividad ?? index}-${block.nombre ?? ''}`,
      label: formatSentenceValue(block.nombre?.trim() || EMPTY_PLACEHOLDER),
      hoursLabel: `${summaryHours(block.horas)} ${HOURS_UNIT_SUFFIX}`,
    }));
}

export function isPlantLinkageType(
  linkageType: LinkageTypeItem | null,
): boolean {
  return linkageType?.esPlanta === PLANT_FLAG_VALUE;
}

export function sumSelectedProfessorsBudget(
  professors: readonly ProfessorLoadItem[],
): number {
  let total = 0;

  for (const professor of professors) {
    const amount = professor.totalContrato;
    if (amount != null && Number.isFinite(amount) && amount > 0) {
      total += amount;
    }
  }

  return Math.round(total * DECIMAL_PRECISION_FACTOR) / DECIMAL_PRECISION_FACTOR;
}

export function intersectNextStates(
  professors: ProfessorLoadItem[],
): ProfessorLoadState[] {
  if (!professors.length) {
    return [];
  }

  const firstTransitions = (professors[0].estadosSiguientes ?? []).filter(
    (state): state is ProfessorLoadState & { id: number } => state.id != null,
  );

  if (!firstTransitions.length) {
    return [];
  }

  let commonIds = new Set<number>(firstTransitions.map((state) => state.id));

  for (let i = 1; i < professors.length; i++) {
    const currentIds = new Set<number>(
      (professors[i].estadosSiguientes ?? [])
        .map((state) => state.id)
        .filter((id): id is number => id != null),
    );

    commonIds = new Set<number>(
      Array.from(commonIds).filter((id) => currentIds.has(id)),
    );

    if (!commonIds.size) {
      return [];
    }
  }

  return firstTransitions.filter((state) => commonIds.has(state.id));
}

function resolveAssignedHoursNumber(
  professor: ProfessorLoadItem,
): number | null {
  if (
    professor.horasAsignadas != null &&
    Number.isFinite(professor.horasAsignadas)
  ) {
    return professor.horasAsignadas;
  }

  const raw = professor.horas?.trim() ?? '';
  if (!raw) {
    return null;
  }

  const parsed = Number(raw.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatIsoDateShort(value: string | null | undefined): string {
  const raw = value?.trim() ?? '';
  if (!raw) {
    return '';
  }

  const isoDate = raw.split('T')[0];
  const parts = isoDate.split('-');
  if (parts.length !== 3) {
    return isoDate;
  }

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
