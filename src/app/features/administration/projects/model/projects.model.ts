/**
 * Autor: GRUPO DE DESARROLLO ESPECÍFICO - CIADTI - Universidad de Pamplona
 * Modificaciones:
 * 09/11/2026 - Leonel Antonio Perez Rios - Modelo general de proyectos, participantes y actividades
 * 10/11/2026 - Leonel Antonio Perez Rios - Limpieza y refactorización del modelo, remoción de funciones y tipos en desuso
 * 13/11/2026 - Inclusión de CostCenterOption, funciones de participantes, centro de costo y programa
 */

import { Option } from '../../../../shared/components/form/select/select';
import { formatSentenceValue } from '../../../../shared/utils/normalized-text.util';

export interface ProjectLookup {
  id: number;
  nombre: string;
  codigo?: string;
}

export interface CoordinacionSupervisionItem {
  id: number;
  idPadre: number | null;
  nombre: string;
  esAcademica?: string;
  nivel?: number;
  esGestionable: boolean;
}

export interface CostCenterOption {
  id: number;
  codigo: string;
  nombre: string;
}

export interface CentroCostoItem {
  id: number;
  descripcion: string;
  codigo: string;
}

export interface ProgramaCentrosCostoItem {
  id: number;
  codigo?: string | null;
  nombre: string;
  grupo?: string | null;
  centrosCosto: CentroCostoItem[];
}

export interface CoordinacionCentrosCostoResponse {
  id?: number | null;
  nombre?: string | null;
  centrosCosto: CentroCostoItem[];
  programas: ProgramaCentrosCostoItem[];
}

export interface ParticipantFunctionOption {
  codigo: string;
  nombre: string;
}

export interface ParticipantLevelOption {
  codigo: string;
  nombre: string;
}

export interface DayOfWeekOption {
  codigo: string;
  nombre: string;
  abreviacion: string;
}

export interface DayScheduleState {
  dia: string;
  nombre: string;
  abreviacion: string;
  activo: boolean;
  horaInicio: string;
  horaFin: string;
}

export interface ParticipantScheduleSlot {
  dia: string;
  horaInicio: string;
  horaFin: string;
}

export interface ParticipantSchedule {
  dias: string[];
  horaInicio: string;
  horaFin: string;
}

export interface ParticularSubjectGroupPeriod {
  id: number;
  anio: number | null;
  periodo: string | null;
  codigoPeriodo: string | null;
  idTipoPeriodo?: number | null;
  tipoPeriodo?: string | null;
}

export interface ParticularSubjectGroupRegionalUnit {
  id: number | null;
  nombre: string | null;
}

export interface ParticularSubjectGroupOption {
  id: number;
  nombre: string;
  capacidad?: number | null;
  periodo?: ParticularSubjectGroupPeriod | null;
  unidadRegional?: ParticularSubjectGroupRegionalUnit | null;
}

export interface ParticipantDataPayload {
  funcion?: string;
  nivel?: string;
  idGrupo?: number | null;
  horario?: ParticipantScheduleSlot[] | ParticipantSchedule;
  [key: string]: unknown;
}

export interface ProjectGroupOption {
  id: number;
  nombre: string;
  descripcion?: string | null;
}

export interface CoordinationOption {
  id: number;
  nombre: string;
  descripcion?: string | null;
}

export interface TipoActividadComponenteOption {
  codigo: string;
  descripcion: string;
  requiereFuncion: boolean;
  requiereNivel: boolean;
  requiereHorario: boolean;
  aplicaPrograma: boolean;
}

export interface TipoActividadProyectoItem {
  id: number;
  idPadre: number | null;
  nombre: string;
  nombrePadre: string | null;
  nombreCompleto: string;
  descripcion: string | null;
  componente: string | null;
  esSeleccionable: boolean;
  requiereFuncion?: boolean;
  requiereNivel?: boolean;
  requiereHorario?: boolean;
  aplicaPrograma?: boolean;
  minimoHoras?: number | null;
  maximoHoras?: number | null;
}

export interface ProjectParticularSubjectSummary {
  id: number;
  codigoMateria?: string | null;
  nombreMateria?: string | null;
  idPrograma?: number | null;
  codigoPrograma?: string | null;
  nombrePrograma?: string | null;
  tipoMateria?: string | null;
  tipoMateriaDescripcion?: string | null;
}

export interface ProjectItem {
  id: number;
  codigo?: string | null;
  idTipoActividad: number;
  idCoordinacion: number;
  idProyectoPadre?: number | null;
  idMateriaTdg?: number | null;
  materiaParticular?: ProjectParticularSubjectSummary | null;
  idProyectoGrupo?: number | null;
  proyectoGrupoNombre?: string | null;
  nombre: string;
  descripcion?: string | null;
  actaConsejo?: string | null;
  numeroActa?: string | null;
  fechaActa?: string | null;
  activo?: string | null;
  estado?: string | null;
  tipoActividad?: ProjectLookup | null;
  coordinacion?: ProjectLookup | null;
  totalDocentes?: number;
  totalEstudiantes?: number;
  idConvocatoriaProyectos?: number | null;
  idTipoProyecto?: number | null;
  monto?: string | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  convocatoriaProyectos?: ProjectLookup | null;
  tipoProyecto?: ProjectLookup | null;
}

export interface ProjectFormData {
  codigo?: string | null;
  nombre: string;
  descripcion?: string | null;
  actaConsejo?: string | null;
  numeroActa?: string | null;
  fechaActa?: string | null;
  activo?: string | null;
  idTipoActividad: number;
  idCoordinacion: number;
  idProyectoPadre?: number | null;
  idMateriaParticular?: number | null;
  idProyectoGrupo?: number | null;
  estado?: string;
  monto?: string;
  fechaInicio?: string;
  fechaFin?: string;
  idConvocatoriaProyectos?: number;
  idTipoProyecto?: number;
}

export interface ProjectPersonItem {
  id: number;
  idProyecto: number;
  idPersonaGeneral: number;
  nombreCompleto: string;
  documento?: string;
  idTipoActividad?: number | null;
  tipoActividad?: ProjectLookup | null;
  horas: string;
  observacion: string | null;
  idCentroCosto?: number | null;
  centroCostoNombre?: string | null;
  centroCostoCodigo?: string | null;
  idPrograma?: number | null;
  programaNombre?: string | null;
  programaCodigo?: string | null;
  idGrupo?: number | null;
  nombreGrupo?: string | null;
  funcion?: string | null;
  nivel?: string | null;
  horario?: ParticipantSchedule | ParticipantScheduleSlot[] | null;
  data?: string | null;
  estado?: string;
  esActivo?: '1' | '0' | 'S' | 'N' | string;
}

export interface ProjectPersonFormData {
  idProyecto: number;
  idPersonaGeneral: number;
  idTipoActividad?: number | null;
  tipoActividad?: ProjectLookup | null;
  horas: string;
  observacion?: string | null;
  idCentroCosto?: number | null;
  idPrograma?: number | null;
  idGrupo?: number | null;
  funcion?: string | null;
  nivel?: string | null;
  horario?: ParticipantSchedule | ParticipantScheduleSlot[] | null;
  data?: string | null;
  estado?: '1' | '0' | string;
  esActivo?: '1' | '0' | string;
}

export interface DeleteBulkProjectsRequest {
  ids: number[];
}

export interface ProjectStudentItem {
  id: number;
  idProyecto: number;
  idPersonaGeneral: number;
  idEstudiantePensum?: number | null;
  documento?: string;
  nombreCompleto: string;
  idPrograma?: number | null;
  nombrePrograma?: string | null;
  idCentroCosto?: number | null;
  nombreCentroCosto?: string | null;
}

export interface StudentSearchItem {
  idPersonaGeneral: number;
  documento?: string | null;
  nombreCompleto: string;
  idEstudiantePensum?: number | null;
  idPrograma?: number | null;
  nombrePrograma?: string | null;
}

export interface ProjectStudentFormData {
  id?: number;
  idProyecto: number;
  idPersonaGeneral: number;
  idEstudiantePensum?: number | null;
}

const GROUP_LABEL_SEPARATOR = ' | ';
const GROUP_PERIOD_SEPARATOR = '-';
const CODE_NAME_SEPARATOR = ' - ';
const GROUP_PREFIX_PATTERN = /^grupo\b/i;
const GROUP_NAME_PREFIX = 'Grupo ';
const GROUP_PERIOD_PREFIX = 'Periodo ';
const GROUP_CAPACITY_PREFIX = 'Cupo: ';
const FALLBACK_REGIONAL_UNIT_GROUP = 'Sin unidad regional';
const ES_CO_LOCALE = 'es-CO';

export function formatCodeAndName(
  code: string | null | undefined,
  name: string | null | undefined,
): string {
  const cleanCode = code?.trim() ?? '';
  const cleanName = name?.trim() ? formatSentenceValue(name) : '';
  if (cleanCode && cleanName) {
    return `${cleanCode}${CODE_NAME_SEPARATOR}${cleanName}`;
  }
  return cleanName || cleanCode;
}

export function formatParticularSubjectLabel(
  subject: ProjectParticularSubjectSummary | null | undefined,
): string {
  if (!subject) {
    return '';
  }
  return formatCodeAndName(subject.codigoMateria, subject.nombreMateria);
}

export function formatParticularSubjectProgramLabel(
  subject: ProjectParticularSubjectSummary | null | undefined,
): string {
  if (!subject) {
    return '';
  }
  return formatCodeAndName(subject.codigoPrograma, subject.nombrePrograma);
}

export function parsePositiveIntegerId(value: unknown): number | null {
  if (value == null || value === '') {
    return null;
  }
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : null;
}

export function formatParticularSubjectGroupName(
  nombre: string | null | undefined,
  id: number,
): string {
  const cleanName = nombre?.trim() || String(id);
  return GROUP_PREFIX_PATTERN.test(cleanName)
    ? cleanName
    : `${GROUP_NAME_PREFIX}${cleanName}`;
}

export function formatParticularSubjectGroupPeriod(
  periodo: ParticularSubjectGroupPeriod | null | undefined,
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

export function formatParticularSubjectRegionalUnit(
  unidadRegional: ParticularSubjectGroupRegionalUnit | null | undefined,
): string {
  const rawName = unidadRegional?.nombre?.trim() ?? '';
  return rawName ? formatSentenceValue(rawName) : '';
}

export function toParticularSubjectGroupSelectOption(
  group: ParticularSubjectGroupOption,
): Option {
  const displayName = formatParticularSubjectGroupName(group.nombre, group.id);
  const periodLabel = formatParticularSubjectGroupPeriod(group.periodo);
  const regionalUnitLabel = formatParticularSubjectRegionalUnit(group.unidadRegional);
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

export function buildParticularSubjectGroupOptions(
  groups: ParticularSubjectGroupOption[] | null | undefined,
): Option[] {
  if (!groups || groups.length === 0) {
    return [];
  }

  return [...groups]
    .sort((left, right) => {
      const leftUnit = formatParticularSubjectRegionalUnit(left.unidadRegional);
      const rightUnit = formatParticularSubjectRegionalUnit(right.unidadRegional);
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

      const nameCompare = (left.nombre ?? '').localeCompare(right.nombre ?? '', ES_CO_LOCALE);
      if (nameCompare !== 0) {
        return nameCompare;
      }

      return (left.periodo?.tipoPeriodo ?? '').localeCompare(
        right.periodo?.tipoPeriodo ?? '',
        ES_CO_LOCALE,
      );
    })
    .map(toParticularSubjectGroupSelectOption);
}

export function resolveProjectLookupName(
  lookup: ProjectLookup | null | undefined,
): string {
  return lookup?.nombre?.trim() || '-';
}

export function enrichProjectItem(
  item: ProjectItem,
  activityTypeMap?: Map<number, string> | null,
  coordinacionMap?: Map<number, string> | null,
): ProjectItem {
  const tipoActividadNombre =
    item.tipoActividad?.nombre ||
    activityTypeMap?.get(item.idTipoActividad) ||
    '';

  const coordinacionNombre =
    item.coordinacion?.nombre ||
    coordinacionMap?.get(item.idCoordinacion) ||
    '';

  return {
    ...item,
    tipoActividad: {
      id: item.idTipoActividad,
      nombre: tipoActividadNombre,
    },
    coordinacion: {
      id: item.idCoordinacion,
      nombre: coordinacionNombre,
    },
  };
}
