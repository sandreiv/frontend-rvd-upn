import { formatSentenceValue } from '../../../../shared/utils/normalized-text.util';
import type { Option as SelectOption } from '../../../../shared/components/form/select/select';

export interface ClasificacionDocenteItem {
  id: number;
  descripcion: string;
}

export interface DedicacionDocenteItem {
  id: number;
  descripcion: string;
}

export interface TipoHorasItem {
  valor: string;
  descripcion: string;
}

export interface TipoVinculacionDTO {
  id: number;
  idClasificacionDocente?: number | null;
  idDedicacionDocente?: number | null;
  minimo?: number | string | null;
  maximo?: number | string | null;
  tipoHoras?: string | null;
  formaPago?: string | null;
  tipoContrato?: string | null;
  esPlanta?: number | null;
  esMedioTiempo?: number | null;
  estado?: string | null;
}

export interface TipoVinculacionConvocatoriaItem {
  id?: number | null;
  idTipoVinculacion: number;
  nombreTipoVinculacion?: string | null;
  estado?: string | null;
}

export interface PeriodoExtensionDTO {
  id?: number | null;
  idPeriodoUniversidad: number;
  nombrePeriodo?: string | null;
}

export interface PreloadCallPeriodApi {
  id?: number | string | null;
  anio?: number | string | null;
  ano?: number | string | null;
  periodo?: string | number | null;
  codigoPeriodo?: string | null;
  idTipoPeriodo?: number | string | null;
  tipoPeriodo?: string | null;
}

export interface PreloadCallItem {
  id: number;
  nombre: string;
  descripcion: string;
  idPeriodoUniversidad: number;
  periodoUniversidad: string;
  periodo: UniversityPeriodItem | null;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  idRelacion: number | null;
  esIntersemestral: string;
}

export interface PreloadCallListApiItem {
  id?: number | string;
  idConvocatoria?: number | string;
  nombre?: string | null;
  descripcion?: string | null;
  idPeriodoUniversidad?: number | string | null;
  periodoUniversidad?: string | null;
  periodo?: PreloadCallPeriodApi | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  estado?: string | null;
  idRelacion?: number | string | null;
  esIntersemestral?: string | null;
}

export interface PreloadCallDetailFecha {
  id?: number;
  codigo?: string;
  fechaInicio?: string;
  fechaFin?: string;
}

export interface ConvocatoriaFormularioDTO {
  id?: number | null;
  idPeriodoUniversidad: number;
  idRelacion?: number | null;
  nombre: string;
  descripcion?: string | null;
  fechaInicio: string;
  fechaFin: string;
  estado?: string | null;
  esIntersemestral: string;
  vinculaciones: TipoVinculacionConvocatoriaItem[];
  periodosExtension?: PeriodoExtensionDTO[];
  fechas?: PreloadCallDetailFecha[];
}

export type PreloadCallDetailResponse = ConvocatoriaFormularioDTO;

export interface UniversityPeriodItem {
  id: number;
  ano?: number;
  anio?: number;
  periodo: string;
  codigoPeriodo?: string | null;
  idTipoPeriodo?: number | null;
  tipoPeriodo?: string | null;
}

export function formatUniversityPeriodLabel(period: UniversityPeriodItem): string {
  const anio = period.anio ?? period.ano ?? '';
  let tipo = '';
  if (period.tipoPeriodo?.trim()) {
    const raw = period.tipoPeriodo.trim().toLowerCase();
    tipo = ` · ${raw.charAt(0).toUpperCase() + raw.slice(1)}`;
  }
  const codigo = period.codigoPeriodo ? ` (${period.codigoPeriodo})` : '';
  return `${anio} - ${period.periodo}${codigo}${tipo}`;
}

export function toUniversityPeriodSelectOption(period: UniversityPeriodItem): SelectOption {
  const anio = period.anio ?? period.ano ?? '';
  const codigo = period.codigoPeriodo?.trim() ? ` (${period.codigoPeriodo.trim()})` : '';
  return {
    value: String(period.id),
    label: `${anio} - ${period.periodo}${codigo}`,
    badge: formatSentenceValue(period.tipoPeriodo?.trim()) || undefined,
  };
}

export interface PersonaAutorizaConvocatoriaItem {
  id: number;
  documentoIdentidad: string;
  nombreCompleto: string;
  telefonoCelular?: string | null;
}

export interface SearchGeneralPersonParams {
  nombre?: string;
  documento?: string;
  idModalidadContratacion?: number;
  idConvocatoria?: number;
}

export interface ModalityFormItem {
  id: string;
  cotcId?: number;
  fechaId?: number;
  tipoModalidad: string;
  tipoModalidadLabel: string;
  fechaInicio: string | null;
  fechaFin: string | null;
  diasVacaciones: number | null;
  semanas: number | null;
}

export function resolvePreloadCallListId(item: PreloadCallListApiItem): number | null {
  const candidates = [item.id, item.idConvocatoria];
  for (const value of candidates) {
    if (value == null || value === '') continue;
    const parsed = Number(value);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function resolveIdRelacion(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) || parsed <= 0 ? null : parsed;
}

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizePreloadCallPeriod(
  periodo: PreloadCallPeriodApi | null | undefined,
): UniversityPeriodItem | null {
  if (periodo == null) return null;

  const id = toFiniteNumber(periodo.id);
  if (id == null || id <= 0) return null;

  const anio = toFiniteNumber(periodo.anio);
  const ano = toFiniteNumber(periodo.ano);
  const year = anio ?? ano;

  return {
    id,
    anio: year ?? undefined,
    ano: ano ?? anio ?? undefined,
    periodo: periodo.periodo == null ? '' : String(periodo.periodo).trim(),
    codigoPeriodo: periodo.codigoPeriodo?.trim() || null,
    idTipoPeriodo: toFiniteNumber(periodo.idTipoPeriodo),
    tipoPeriodo: periodo.tipoPeriodo?.trim() || null,
  };
}

/** `periodo.periodo` vale "1" o "2". */
export function isSecondPreloadCallPeriod(
  periodo: Pick<UniversityPeriodItem, 'periodo'> | null | undefined,
): boolean {
  return periodo?.periodo?.trim() === '2';
}

export function resolvePreloadCallYear(item: PreloadCallItem | null | undefined): number {
  const year = item?.periodo?.anio ?? item?.periodo?.ano;
  if (year != null && year > 0) return year;

  const yearMatch = item?.periodoUniversidad?.match(/\d{4}/);
  if (yearMatch) return Number(yearMatch[0]);

  return new Date().getFullYear();
}

export function normalizePreloadCallListItem(item: PreloadCallListApiItem): PreloadCallItem | null {
  const id = resolvePreloadCallListId(item);
  if (id == null) return null;

  return {
    id,
    nombre: item.nombre ?? '',
    descripcion: item.descripcion ?? '',
    idPeriodoUniversidad: item.idPeriodoUniversidad != null ? Number(item.idPeriodoUniversidad) : 0,
    periodoUniversidad: item.periodoUniversidad ?? '',
    periodo: normalizePreloadCallPeriod(item.periodo),
    fechaInicio: item.fechaInicio ?? '',
    fechaFin: item.fechaFin ?? '',
    estado: item.estado ?? '1',
    idRelacion: resolveIdRelacion(item.idRelacion),
    esIntersemestral: item.esIntersemestral === '1' ? '1' : '0',
  };
}
