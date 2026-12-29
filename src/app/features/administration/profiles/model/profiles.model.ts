export const PROCESS_PROFILE_FLAG = '1';
export const PROCESS_CODES_SEPARATOR = ',';

export interface ProfileProcessOption {
  codigo: string;
  descripcion: string;
}

export interface ProfileCodeOption {
  codigo: string;
  descripcion: string;
}

export interface ProfileItem {
  id: number;
  nombre: string;
  descripcion: string;
  proceso: string | null;
  esProceso: string;
  codigo: string | null;
}

export function isProcessProfile(
  profile: Pick<ProfileItem, 'esProceso'> | null | undefined,
): boolean {
  return (profile?.esProceso ?? '').trim() === PROCESS_PROFILE_FLAG;
}

export function parseProfileProcessCodes(
  raw: string | null | undefined,
): string[] {
  if (!raw?.trim()) {
    return [];
  }

  const seen = new Set<string>();
  for (const token of raw.split(PROCESS_CODES_SEPARATOR)) {
    const cleaned = token.trim().toUpperCase();
    if (cleaned) {
      seen.add(cleaned);
    }
  }

  return Array.from(seen);
}

export function serializeProfileProcessCodes(
  codes: readonly string[],
): string {
  return Array.from(
    new Set(codes.map((code) => code.trim().toUpperCase()).filter(Boolean)),
  ).join(PROCESS_CODES_SEPARATOR);
}

export interface ProfileFormData {
  nombre: string;
  descripcion: string;
  proceso: string;
  esProceso: string;
  codigo: string;
}

export interface ProfileStatesFormData {
  estadosIds: number[];
  estadosSiguientesIds: number[];
}

export interface ProfilePersonItem {
  idPersonaGeneral: number;
  documentoIdentidad: string;
  nombreCompleto: string;
}

export interface ProfilePersonsFormData {
  personasIds: number[];
}

export interface ProfilePermissionItem {
  idEstadoSiguiente: number;
  idEstadoOrigen: number;
  idEstadoDestino: number;
  nombreEstadoDestino: string;
}