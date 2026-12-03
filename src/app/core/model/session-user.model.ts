export interface SessionProfile {
  idPerfil: number;
  nombre: string;
  codigo: string;
}

export interface SessionUser {
  username: string;
  nombreCompleto: string;
  idPersona: number | string | null;
  roles: string[];
  idAplicacion: number;
  perfiles: SessionProfile[];
}

export interface BootstrapResponse {
  accessToken: string;
  type?: string;
  username?: string;
  nombreCompleto?: string;
  idPersona?: string | number;
  roles?: string[];
  usuario?: SessionUser;
}