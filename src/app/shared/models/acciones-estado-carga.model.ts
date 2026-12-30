import { FloatingActionTone } from '../ui/floating-action-bar/floating-action-bar.types';
import { NewModalVariantName } from '../ui/icon/icons';

export type VarianteBotonTransicionEstado = 'primary' | 'error';

const BASE_DECIMAL = 10;

export function parsearOrdenEstado(
  orden: string | null | undefined,
): number | null {
  if (orden == null || !orden.trim()) {
    return null;
  }

  const valor = Number.parseInt(orden.trim(), BASE_DECIMAL);
  return Number.isNaN(valor) ? null : valor;
}

export function esTransicionRetroceso(
  ordenActual: string | null | undefined,
  ordenDestino: string | null | undefined,
): boolean {
  const actual = parsearOrdenEstado(ordenActual);
  const destino = parsearOrdenEstado(ordenDestino);

  return actual !== null && destino !== null && destino < actual;
}

export function varianteBotonEstado(
  ordenActual: string | null | undefined,
  ordenDestino: string | null | undefined,
): VarianteBotonTransicionEstado {
  return esTransicionRetroceso(ordenActual, ordenDestino)
    ? 'error'
    : 'primary';
}

export function tonoBarraFlotanteEstado(
  ordenActual: string | null | undefined,
  ordenDestino: string | null | undefined,
): FloatingActionTone {
  return esTransicionRetroceso(ordenActual, ordenDestino)
    ? 'danger'
    : 'primary';
}

export function varianteModalConfirmacionEstado(
  ordenActual: string | null | undefined,
  ordenDestino: string | null | undefined,
): NewModalVariantName {
  return esTransicionRetroceso(ordenActual, ordenDestino)
    ? 'danger'
    : 'info';
}

export function ordenarEstadosRechazoPrimero<T extends { orden?: string | null }>(
  estados: readonly T[],
  ordenActual: string | null | undefined,
): T[] {
  return [...estados].sort((a, b) => {
    const aEsRetroceso = Number(esTransicionRetroceso(ordenActual, a.orden));
    const bEsRetroceso = Number(esTransicionRetroceso(ordenActual, b.orden));
    if (aEsRetroceso !== bEsRetroceso) {
      return bEsRetroceso - aEsRetroceso;
    }

    const aOrden = parsearOrdenEstado(a.orden);
    const bOrden = parsearOrdenEstado(b.orden);
    if (aOrden !== null && bOrden !== null) {
      return aOrden - bOrden;
    }
    return 0;
  });
}
