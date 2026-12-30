import { AppIconName } from '../../shared/ui/icon/icons';

export interface FuncRouteItem {
  path: string;
  icon: AppIconName;
}

/**
 * Código padre de Vortal → ruta Angular e icono del sidebar.
 * urlRecurso de Vortal es el endpoint del backend, no el router.
 *
 * Padres apli_id 55200 (vortal.funcionalidad):
 * 01 Convocatoria precarga | 02 Carga docente | 03 Administración
 * 04 Verificación decano | 05 Verificación viceacadémica
 * 06 Verificación talento humano | 07 Proyectos
 * 08 Resoluciones | 09 Verificación rectoría
 */
export const FUNC_ROUTE_MAP: Record<string, FuncRouteItem> = {
  '01': {
    path: '/rvd/convocatoria-precarga',
    icon: 'call',
  },
  '02': {
    path: '/rvd/precarga-docente',
    icon: 'paperAirplane',
  },
  '03': {
    path: '/rvd/administracion',
    icon: 'adjustmentsHorizontal',
  },
  '04': {
    path: '/rvd/verificacion-decano',
    icon: 'check',
  },
  '05': {
    path: '/rvd/verificacion-viceacademica',
    icon: 'academicCap',
  },
  '06': {
    path: '/rvd/verificacion-talento-humano',
    icon: 'hiringCall',
  },
  '07': {
    path: '/rvd/proyectos',
    icon: 'briefcase',
  },
  '08': {
    path: '/rvd/resoluciones',
    icon: 'award',
  },
  '09': {
    path: '/rvd/verificacion-rectoria',
    icon: 'buildingOffice',
  },
};

export function resolveFuncCodigoFromUrl(url: string): string | null {
  const path = url.split('?')[0].split('#')[0];
  const entries = Object.entries(FUNC_ROUTE_MAP);
  let match: string | null = null;
  let matchLength = -1;

  forNextEntries(entries, (codigo, item) => {
    if (!path.startsWith(item.path)) {
      return;
    }

    if (item.path.length > matchLength) {
      match = codigo;
      matchLength = item.path.length;
    }
  });

  return match;
}

function forNextEntries(
  entries: [string, FuncRouteItem][],
  callback: (codigo: string, item: FuncRouteItem) => void,
): void {
  const length = entries.length;

  for (let i = 0; i < length; i++) {
    callback(entries[i][0], entries[i][1]);
  }
}
