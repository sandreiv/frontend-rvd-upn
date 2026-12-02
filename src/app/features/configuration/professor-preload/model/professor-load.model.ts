import { forNext } from '../../../../core/utils/for-next.function';

export interface ProfessorLoadState {
  id: number | null;
  nombre: string | null;
  descripcion: string | null;
  orden: string | null;
  tipo: string | null;
}

export interface ProfessorLoadItem {
  idPersonaGeneral: number | null;
  documentoIdentidad?: string | null;
  nombreCompleto: string | null;
  idCargaDocente: number | null;
  idTipoVinculacionConvocatoria: number | null;
  idCategoriaCatedratico: number | null;
  idCoordinacion: number | null;
  nombreCoordinacion?: string | null;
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
}

/** Grupo de GET /configuration/load/next-states: un perfil y sus destinos. */
export interface ProfileNextStates {
  idPerfil: number | null;
  nombrePerfil: string | null;
  estadosSiguientes: ProfessorLoadState[] | null;
}

/**
 * Destinos que el usuario puede aplicar.
 * El nombre del perfil debe coincidir con alguno de los roles del token.
 */
export function nextStatesForRoles(
  groups: ProfileNextStates[] | null | undefined,
  roles: string[] | null | undefined,
): ProfessorLoadState[] {
  const allowed = new Set<string>();
  forNext(roles, (role) => {
    const key = roleKey(role);
    if (key) {
      allowed.add(key);
    }
  });

  const states: ProfessorLoadState[] = [];
  const seen = new Set<number>();
  forNext(groups, (group) => {
    const profile = roleKey(group.nombrePerfil);
    if (!profile || !allowed.has(profile)) {
      return;
    }

    forNext(group.estadosSiguientes, (state) => {
      if (state.id == null || seen.has(state.id)) {
        return;
      }

      seen.add(state.id);
      states.push(state);
    });
  });

  return states;
}

function roleKey(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleUpperCase('es-CO');
}

/** Orden del estado Registrado. El alta deja la carga en ese punto del flujo. */
export const REGISTERED_LOAD_STATE_ORDER = '1';

export function isRegisteredLoadState(
  estado: ProfessorLoadState | null | undefined,
): boolean {
  return String(estado?.orden ?? '').trim() === REGISTERED_LOAD_STATE_ORDER;
}

/** Cuerpo de POST /configuration/load/change-professor-load-state. */
export interface ChangeProfessorLoadStateRequest {
  idCargaDocente: number;
  idEstado: number;
  idEstadoDestino: number;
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
