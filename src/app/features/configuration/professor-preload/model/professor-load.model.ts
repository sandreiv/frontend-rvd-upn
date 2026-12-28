export interface ProfessorLoadState {
  id: number | null;
  nombre: string | null;
  descripcion: string | null;
  orden: string | null;
  tipo: string | null;
}

export interface ProfessorActivityBlockHours {
  idTipoActividad: number | null;
  nombre: string | null;
  horas: number | null;
}

export interface ProfessorLoadItem {
  idPersonaGeneral: number | null;
  documentoIdentidad?: string | null;
  nombreCompleto: string | null;
  idCargaDocente: number | null;
  idTipoVinculacionConvocatoria: number | null;
  idCategoriaCatedratico: number | null;
  categoriaCatedratico?: string | null;
  idCategoriaEscalafon?: number | null;
  categoriaEscalafon?: string | null;
  idCoordinacion: number | null;
  nombreCoordinacion?: string | null;
  idEstado?: number | null;
  estadoCarga: ProfessorLoadState | null;
  cargaFechaInicio: string | null;
  cargaFechaFin: string | null;
  valorContrato: number | null;
  valorPrestaciones: number | null;
  asignacionSalarial: number | null;
  totalContrato: number | null;
  horas: string | null;
  valorHora: number | null;
  puntos: string | null;
  valorPunto: number | null;
  semanas: string | null;
  onceMeses: string | null;
  tieneActividades: number | null;
  idsCoordinacionesDetalle?: string | null;
  horasAsignadas?: number | null;
  ultimoComentario?: string | null;
  horasPorBloque?: ProfessorActivityBlockHours[] | null;
  estadosSiguientes?: ProfessorLoadState[] | null;
}

export interface ExistingConvocatoriaAssignment {
  idTipoVinculacionConvocatoria: number | null;
  idCoordinacion: number | null;
  linkageLabel: string;
  coordinationName: string;
}

/** Destino anidado de un estado siguiente. */
export interface NextLoadStateRef {
  id: number | null;
  nombre: string | null;
}

/**
 * Estado siguiente de GET /configuration/load/next-states.
 * El backend ya filtra por el perfil Director de la persona autenticada.
 */
export interface LoadNextState extends ProfessorLoadState {
  estadosSiguientes: NextLoadStateRef[] | null;
}

/** Orden del estado Registrado. El alta deja la carga en ese punto del flujo. */
export const REGISTERED_LOAD_STATE_ORDER = '1';

export function isRegisteredLoadState(
  estado: ProfessorLoadState | null | undefined,
): boolean {
  return String(estado?.orden ?? '').trim() === REGISTERED_LOAD_STATE_ORDER;
}

/**
 * Cuerpo del cambio de estado de una carga.
 * comentario es opcional: el decano lo guarda en ESCA_COMENTARIO.
 * Vacío o ausente deja esa columna nula.
 */
export interface ChangeProfessorLoadStateRequest {
  idCargaDocente: number;
  idEstado: number;
  idEstadoDestino: number;
  comentario?: string | null;
}

export interface BulkChangeProfessorLoadStateItem {
  idCargaDocente: number;
  idEstado: number;
}

export interface BulkChangeProfessorLoadStateRequest {
  cargas: BulkChangeProfessorLoadStateItem[];
  idEstadoDestino: number;
  comentario?: string | null;
}

const NN_LABEL = 'NN';

export function professorLoadDisplayName(item: ProfessorLoadItem): string {
  if (item.idPersonaGeneral == null) {
    return NN_LABEL;
  }

  return item.nombreCompleto?.trim() || NN_LABEL;
}

export type ProfessorLoadBadgeTone =
  | 'success'
  | 'brand'
  | 'info'
  | 'purple'
  | 'warning'
  | 'error'
  | 'gray';

export interface ProfessorLoadStatus {
  label: string;
  tone: ProfessorLoadBadgeTone;
}

export function professorLoadStatus(
  estado: ProfessorLoadState | null | undefined,
): ProfessorLoadStatus | null {
  const label = estado?.nombre?.trim() || estado?.descripcion?.trim() || '';
  if (!label) {
    return null;
  }

  return {
    label,
    tone: professorLoadTone(estado?.orden),
  };
}

function professorLoadTone(
  orden: string | null | undefined,
): ProfessorLoadBadgeTone {
  switch ((orden ?? '').trim()) {
    case '1':
      return 'gray';
    case '2':
      return 'success';
    case '3':
      return 'success';
    case '4':
      return 'warning';
    default:
      return 'gray';
  }
}
