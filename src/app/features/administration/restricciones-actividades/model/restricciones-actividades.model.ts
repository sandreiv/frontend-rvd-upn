/**
 * Autor: GRUPO DE DESARROLLO ESPECÍFICO - CIADTI - Universidad de Pamplona
 * Modificaciones:
 * 02/12/2026 Juan Diego Florez Vera - Creación inicial: restricciones de actividades (tablas básicas)
 */

export interface CatalogoOpcion {
  id: number;
  nombre: string;
  grupo: string | null;
}

export interface RestriccionActividadItem {
  id: number;
  idTipoVinculacion: number;
  tipoVinculacion: string;
  idTipoActividad: number;
  tipoActividad: string;
}

export interface RestriccionActividadFormData {
  idTipoVinculacion: number | null;
  idTipoActividad: number | null;
}

export interface DeleteBulkRestriccionesRequest {
  ids: number[];
}
