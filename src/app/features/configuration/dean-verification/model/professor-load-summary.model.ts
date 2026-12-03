import { forNext } from '../../../../core/utils/for-next.function';
import { formatSentenceValue } from '../../../../shared/utils/normalized-text.util';
import { formatCurrencyCOP } from '../../professor-preload/model/professor-form.config';

/** Valor de contratación de GET /configuration/dean/professor-load-summary. */
export interface ContractValueSummary {
  valorPrestaciones: number | null;
  salario: number | null;
  totalContrato: number | null;
}

/** Línea de detalle de horas de una actividad. */
export interface ActivityHourDetail {
  unidad: string | null;
  programa: string | null;
  materia: string | null;
  grupo: string | null;
  horas: number | null;
}

/** Actividad con sus horas en el resumen de la carga. */
export interface ActivityHoursItem {
  tipo: string | null;
  codigo: string | null;
  nombre: string | null;
  totalHoras: number | null;
  detalles: ActivityHourDetail[] | null;
}

/** Centro de costo del resumen de la carga. */
export interface CostCenterSummary {
  idCentroCosto: number | null;
  nombre: string | null;
  numeroActividades: number | null;
  totalHoras: number | null;
  porcentaje: number | null;
  valorAsignado: number | null;
}

/** Respuesta de GET /configuration/dean/professor-load-summary. */
export interface ProfessorLoadSummary {
  idCargaDocente: number | null;
  valorContratacion: ContractValueSummary | null;
  horasActividades: ActivityHoursItem[] | null;
  centrosCosto: CostCenterSummary[] | null;
  comentarios: string[] | null;
}

export type SummaryDetailColumn = 'unidad' | 'programa' | 'materia' | 'grupo' | 'horas';

export interface SummaryDetailColumnDef {
  id: SummaryDetailColumn;
  label: string;
  align: 'left' | 'center';
}

export interface SummaryPlainRow {
  nombre: string;
  horas: number | null;
}

/** Bloque de la tarjeta de actividades, según el código del tipo. */
export interface SummaryActivitySection {
  id: string;
  tipo: string;
  title: string;
  totalHoras: number | null;
  columns: SummaryDetailColumnDef[];
  details: ActivityHourDetail[];
  plainRows: SummaryPlainRow[];
}

const COLUMN_DEFS: Record<SummaryDetailColumn, SummaryDetailColumnDef> = {
  unidad: { id: 'unidad', label: 'Unidad', align: 'left' },
  programa: { id: 'programa', label: 'Programa', align: 'left' },
  materia: { id: 'materia', label: 'Materia', align: 'left' },
  grupo: { id: 'grupo', label: 'Grupo', align: 'left' },
  horas: { id: 'horas', label: 'Horas', align: 'center' },
};

const DETAIL_COLUMNS: SummaryDetailColumn[] = [
  'unidad',
  'programa',
  'materia',
  'grupo',
  'horas',
];

/**
 * Columnas de la tabla de detalle, alineadas al formulario de cada componente
 * en el modal de actividades. `plain` agrupa la actividad y sus horas,
 * como las listas sin filas de materia o proyecto.
 */
const CODE_COLUMNS: Record<string, SummaryDetailColumn[] | 'plain'> = {
  ASIGNATURA: ['unidad', 'programa', 'materia', 'grupo', 'horas'],
  PRACTICAEDUCATIVA: ['unidad', 'programa', 'materia', 'grupo', 'horas'],
  APOYO: ['programa', 'materia', 'grupo', 'horas'],
  DIRECCIONTDG: ['programa', 'materia', 'horas'],
  PROYECTOSINVESTIGACION: ['programa', 'materia', 'horas'],
  EXTENSION: ['programa', 'materia', 'horas'],
  PROYECTOSPLAN: ['programa', 'materia', 'grupo', 'horas'],
  GESTIONINSTITUCIONAL: ['programa', 'materia', 'grupo', 'horas'],
  ACTIVIDADESPREDETERMINADAS: 'plain',
  SITUACIONESADMINISTRATIVAS: 'plain',
};

/** Arma las tablas del resumen según el código de cada actividad. */
export function summaryActivitySections(
  activities: ActivityHoursItem[] | null | undefined,
): SummaryActivitySection[] {
  const sections: SummaryActivitySection[] = [];
  const plainIndex = new Map<string, number>();
  let index = 0;

  forNext(activities, (activity) => {
    const code = (activity.codigo ?? '').trim().toUpperCase();
    const layout = CODE_COLUMNS[code] ?? DETAIL_COLUMNS;
    const details = activity.detalles ?? [];

    if (layout === 'plain' && !details.length) {
      pushPlainRow(sections, plainIndex, activity, code, index);
      index += 1;
      return;
    }

    const columnIds = layout === 'plain' ? DETAIL_COLUMNS : layout;
    sections.push({
      id: `detail-${code}-${index}`,
      tipo: activity.tipo?.trim() || '-',
      title: activity.nombre?.trim() || '-',
      totalHoras: activity.totalHoras,
      columns: columnIds.map((id) => COLUMN_DEFS[id]),
      details,
      plainRows: [],
    });
    index += 1;
  });

  return sections;
}

export function summaryDetailValue(
  detail: ActivityHourDetail,
  column: SummaryDetailColumn,
): string {
  if (column === 'horas') {
    return summaryHours(detail.horas);
  }

  return formatSentenceValue(detail[column]);
}

export function summaryMoney(value: number | null | undefined): string {
  if (value == null) {
    return '-';
  }

  return formatCurrencyCOP(value) || '-';
}

export function summaryPercent(value: number | null | undefined): string {
  if (value == null || Number.isNaN(Number(value))) {
    return '-';
  }

  const formatted = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);

  return `${formatted} %`;
}

export function summaryHours(value: number | null | undefined): string {
  if (value == null || Number.isNaN(Number(value))) {
    return '-';
  }

  return String(value);
}

function pushPlainRow(
  sections: SummaryActivitySection[],
  plainIndex: Map<string, number>,
  activity: ActivityHoursItem,
  code: string,
  index: number,
): void {
  const tipo = activity.tipo?.trim() || 'Actividades';
  const key = `${code}|${tipo}`;
  const row: SummaryPlainRow = {
    nombre: activity.nombre?.trim() || '-',
    horas: activity.totalHoras,
  };
  const existing = plainIndex.get(key);

  if (existing == null) {
    plainIndex.set(key, sections.length);
    sections.push({
      id: `plain-${key}-${index}`,
      tipo,
      title: tipo,
      totalHoras: activity.totalHoras,
      columns: [],
      details: [],
      plainRows: [row],
    });
    return;
  }

  const section = sections[existing];
  section.plainRows.push(row);
  section.totalHoras = addHours(section.totalHoras, activity.totalHoras);
}

function addHours(current: number | null, extra: number | null): number | null {
  if (extra == null) {
    return current;
  }

  return (current ?? 0) + extra;
}
