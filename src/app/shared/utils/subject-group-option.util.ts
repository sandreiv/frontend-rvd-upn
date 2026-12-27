import { Option } from '../components/form/select/select';
import { formatSentenceValue } from './normalized-text.util';

export interface SubjectGroupPeriodLike {
  id?: number | null;
  anio?: number | null;
  periodo?: string | null;
  codigoPeriodo?: string | null;
  idTipoPeriodo?: number | null;
  tipoPeriodo?: string | null;
}

export interface SubjectGroupRegionalUnitLike {
  id?: number | null;
  nombre?: string | null;
}

export interface SubjectGroupOptionSource {
  id: number;
  nombre?: string | null;
  capacidad?: number | null;
  periodo?: SubjectGroupPeriodLike | null;
  unidadRegional?: SubjectGroupRegionalUnitLike | null;
}

const GROUP_LABEL_SEPARATOR = ' | ';
const GROUP_PERIOD_SEPARATOR = '-';
const GROUP_PREFIX_PATTERN = /^grupo\b/i;
const GROUP_NAME_PREFIX = 'Grupo ';
const GROUP_PERIOD_PREFIX = 'Periodo ';
const GROUP_CAPACITY_PREFIX = 'Cupo: ';
const FALLBACK_REGIONAL_UNIT_GROUP = 'Sin unidad regional';
const ES_CO_LOCALE = 'es-CO';

export function formatSubjectGroupName(
  nombre: string | null | undefined,
  id: number,
): string {
  const cleanName = nombre?.trim() || String(id);
  return GROUP_PREFIX_PATTERN.test(cleanName)
    ? cleanName
    : `${GROUP_NAME_PREFIX}${cleanName}`;
}

export function formatSubjectGroupPeriod(
  periodo: SubjectGroupPeriodLike | null | undefined,
): string {
  if (periodo?.anio == null) {
    return '';
  }

  const cleanPeriod = periodo.periodo?.trim() ?? '';
  const base = cleanPeriod
    ? `${GROUP_PERIOD_PREFIX}${periodo.anio}${GROUP_PERIOD_SEPARATOR}${cleanPeriod}`
    : `${GROUP_PERIOD_PREFIX}${periodo.anio}`;
  const cleanType = periodo.tipoPeriodo?.trim() ?? '';
  if (!cleanType) {
    return base;
  }

  return `${base}${GROUP_LABEL_SEPARATOR}${formatSentenceValue(cleanType)}`;
}

export function formatSubjectGroupRegionalUnit(
  unidadRegional: SubjectGroupRegionalUnitLike | null | undefined,
): string {
  const rawName = unidadRegional?.nombre?.trim() ?? '';
  return rawName ? formatSentenceValue(rawName) : '';
}

export function toSubjectGroupSelectOption(
  group: SubjectGroupOptionSource,
): Option {
  const displayName = formatSubjectGroupName(group.nombre, group.id);
  const periodLabel = formatSubjectGroupPeriod(group.periodo);
  const regionalUnitLabel = formatSubjectGroupRegionalUnit(group.unidadRegional);
  const capacityBadge =
    group.capacidad != null ? `${GROUP_CAPACITY_PREFIX}${group.capacidad}` : undefined;

  return {
    value: String(group.id),
    label: displayName,
    description: periodLabel || undefined,
    badge: capacityBadge,
    group: regionalUnitLabel || FALLBACK_REGIONAL_UNIT_GROUP,
  };
}

export function buildSubjectGroupSelectOptions(
  groups: readonly SubjectGroupOptionSource[] | null | undefined,
): Option[] {
  if (!groups || groups.length === 0) {
    return [];
  }

  return [...groups]
    .sort((left, right) => {
      const leftUnit = formatSubjectGroupRegionalUnit(left.unidadRegional);
      const rightUnit = formatSubjectGroupRegionalUnit(right.unidadRegional);
      const unitCompare = (leftUnit || FALLBACK_REGIONAL_UNIT_GROUP).localeCompare(
        rightUnit || FALLBACK_REGIONAL_UNIT_GROUP,
        ES_CO_LOCALE,
      );
      if (unitCompare !== 0) {
        return unitCompare;
      }

      const yearDiff = (right.periodo?.anio ?? 0) - (left.periodo?.anio ?? 0);
      if (yearDiff !== 0) {
        return yearDiff;
      }

      const periodCompare = (right.periodo?.periodo ?? '').localeCompare(
        left.periodo?.periodo ?? '',
        ES_CO_LOCALE,
      );
      if (periodCompare !== 0) {
        return periodCompare;
      }

      const nameCompare = (left.nombre ?? '').localeCompare(
        right.nombre ?? '',
        ES_CO_LOCALE,
      );
      if (nameCompare !== 0) {
        return nameCompare;
      }

      return (left.periodo?.tipoPeriodo ?? '').localeCompare(
        right.periodo?.tipoPeriodo ?? '',
        ES_CO_LOCALE,
      );
    })
    .map(toSubjectGroupSelectOption);
}
