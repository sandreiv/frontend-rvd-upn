/**
 * Autor: GRUPO DE DESARROLLO ESPECÍFICO - CIADTI - Universidad de Pamplona
 * Modificaciones:
 * 25/11/2026 - Creación inicial: vinculación de actividades (tablas básicas)
 * 30/11/2026 - Juan Diego Florez Vera - Catálogo de actividades como árbol (idPadre)
 */

export const ESTADO_OPTIONS = [
  {
    value: '1',
    label: 'Activo',
  },
  {
    value: '0',
    label: 'Inactivo',
  },
];

export interface CatalogoOpcion {
  id: number;
  nombre: string;
  grupo: string | null;
}

/**
 * Nodo del árbol de actividades (RVDIES.TIPOACTIVIDADES).
 *
 * `idPadre` permite reconstruir la jerarquía y `esSeleccionable` indica si
 * el nodo puede elegirse en el formulario: los padres inactivos se incluyen
 * para dar contexto, pero no son seleccionables.
 */
export interface CatalogoArbolOpcion {
  id: number;
  idPadre: number | null;
  nombre: string;
  orden: string | null;
  esSeleccionable: boolean;
}

export interface VinculacionActividadItem {
  id: number;
  idTipoVinculacion: number;
  tipoVinculacion: string;
  idTipoActividad: number;
  tipoActividad: string;
  estado: string;
  minimoHoras: string | null;
  maximoHoras: string | null;
}

export interface VinculacionActividadFormData {
  idTipoVinculacion: number | null;
  idTipoActividad: number | null;
  estado: string;
  minimoHoras: string | null;
  maximoHoras: string | null;
}

export interface DeleteBulkVinculacionActividadesRequest {
  ids: number[];
}

export function formatEstado(
  value: string | null | undefined,
): string {
  return value === '1' ? 'Activo' : 'Inactivo';
}
