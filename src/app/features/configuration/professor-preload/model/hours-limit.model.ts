import { forNext } from '../../../../core/utils/for-next.function';
import { ActivityTypeNode } from './professor-activities.model';
import { ProfessorLoadDetailItem } from './professor-load-detail.model';

/** Límites mínimo y máximo de horas configurados directamente en un nodo de actividad. */
export interface ActivityHoursBounds {
  minimo: number | null;
  maximo: number | null;
}

/** Horas que se van a agregar en un guardado, agrupadas por tipo de actividad. */
export interface HoursAddition {
  idTipoActividad: number;
  horas: number;
}

/** Tope que impediría guardar el detalle. */
export interface HoursLimitViolation {
  alcance: 'vinculacion' | 'actividad';
  nombre: string;
  maximo: number;
  total: number;
}

/** Minimo que debe cumplir al aprobar la carga. */
export interface HoursMinimumViolation {
  alcance: 'vinculacion' | 'actividad';
  nombre: string;
  minimo: number;
  total: number;
}

/**
 * Revisa el máximo de la vinculación y, de cada hoja hacia la raíz, el máximo
 * de los tipos de actividad. Igualar un máximo es válido. Un nodo sin
 * maximoHoras no pone tope propio; sus horas siguen contando en el ancestro
 * que sí lo tenga.
 */
export function findHoursLimitViolation(params: {
  tree: ActivityTypeNode[] | null | undefined;
  linkageLimit: number | null;
  saved: ProfessorLoadDetailItem[] | null | undefined;
  additions: HoursAddition[];
}): HoursLimitViolation | null {
  const buckets = hoursByActivity(params.saved);
  forNext(params.additions, (addition) => {
    if (!Number.isFinite(addition.horas) || addition.horas <= 0) {
      return;
    }

    const current = buckets.byType.get(addition.idTipoActividad) ?? 0;
    buckets.byType.set(addition.idTipoActividad, roundHours(current + addition.horas));
  });

  const total = totalHours(buckets);
  if (params.linkageLimit != null && total > params.linkageLimit) {
    return {
      alcance: 'vinculacion',
      nombre: 'Vinculación',
      maximo: params.linkageLimit,
      total,
    };
  }

  let violation: HoursLimitViolation | null = null;
  forNext(params.tree, (node) => {
    if (violation) {
      return;
    }

    violation = activityViolation(node, buckets.byType);
  });

  return violation;
}

/**
 * Busca la primera actividad que tenga detalles y cuyo total de horas
 * sea inferior a su mínimo configurado.
 *
 * Los mínimos se validan sobre las horas acumuladas del subárbol:
 * actividad actual + todas sus actividades descendientes.
 */
export function findHoursMinimumViolation(params: {
  tree: ActivityTypeNode[] | null | undefined;
  linkageMinimum: number | null;
  saved: ProfessorLoadDetailItem[] | null | undefined;
}): HoursMinimumViolation | null {
  const hoursByType = new Map<number, number>();
  const detailTypeIds = new Set<number>();
  let totalHoursAssigned = 0;

  for (const detail of params.saved ?? []) {
    for (const item of detail.detalles ?? []) {
      const idTipoActividad = item.tipoActividad?.id;
      const horas = parseLimit(item.horas) ?? 0;
      totalHoursAssigned += horas;

      if (idTipoActividad != null) {
        // La existencia del detalle se registra incluso si sus horas son 0.
        detailTypeIds.add(idTipoActividad);

        const current = hoursByType.get(idTipoActividad) ?? 0;
        hoursByType.set(
          idTipoActividad,
          roundHours(current + horas),
        );
      }
    }
  }

  const total = roundHours(totalHoursAssigned);
  if (params.linkageMinimum != null && total < params.linkageMinimum) {
    return {
      alcance: 'vinculacion',
      nombre: 'Vinculación',
      minimo: params.linkageMinimum,
      total,
    };
  }

  let violation: HoursMinimumViolation | null = null;
  forNext(params.tree, (node) => {
    if (violation) {
      return;
    }

    violation = findMinimumViolationInNode(
      node,
      hoursByType,
      detailTypeIds,
    );
  });

  return violation;
}

/** Límites mínimo y máximo configurados directamente en el tipo de actividad. */
export function activityOwnHoursBounds(
  node: ActivityTypeNode | null | undefined,
): ActivityHoursBounds {
  if (!node) {
    return { minimo: null, maximo: null };
  }

  return {
    minimo: parseLimit(node.minimoHoras),
    maximo: parseLimit(node.maximoHoras),
  };
}

/**
 * Rango de horas del tipo de actividad.
 * Si el nodo no trae mínimo o máximo, usa el del primer ancestro que sí lo tenga.
 */
export function activityHoursRangeLabel(
  node: ActivityTypeNode,
  tree: ActivityTypeNode[] | null | undefined,
): string | null {
  const minimo = nearestHoursLimit(node, tree, 'minimoHoras');
  const maximo = nearestHoursLimit(node, tree, 'maximoHoras');
  if (minimo == null && maximo == null) {
    return null;
  }

  if (minimo != null && maximo != null) {
    if (minimo === maximo) {
      return `${formatHours(minimo)} h`;
    }

    return `${formatHours(minimo)} – ${formatHours(maximo)} h`;
  }

  if (maximo != null) {
    return `Hasta ${formatHours(maximo)} h`;
  }

  return `Desde ${formatHours(minimo ?? 0)} h`;
}

/** Horas ya guardadas en el nodo y en sus descendientes. */
export function activityAssignedHours(
  node: ActivityTypeNode,
  details: ProfessorLoadDetailItem[] | null | undefined,
): number {
  return subtreeHours(node, hoursByActivity(details).byType);
}

/** Texto de las horas ya asignadas en el nivel. */
export function activityAssignedHoursLabel(
  node: ActivityTypeNode,
  details: ProfessorLoadDetailItem[] | null | undefined,
): string {
  return `${formatHours(activityAssignedHours(node, details))} h`;
}

/** Texto del aviso cuando un guardado supera un máximo. */
export function hoursLimitMessage(violation: HoursLimitViolation): string {
  const maximo = formatHours(violation.maximo);
  const total = formatHours(violation.total);
  if (violation.alcance === 'vinculacion') {
    return `El total de horas supera el máximo de la vinculación (${maximo} h). Quedaría en ${total} h.`;
  }

  return `${violation.nombre} supera su máximo de ${maximo} h. Quedaría en ${total} h.`;
}

/**  Texto del aviso cuando una actividad no cumple el mínimo. */
export function hoursMinimumLimitMessage(violation: HoursMinimumViolation): string {
  const minimo = formatHours(violation.minimo);
  const total = formatHours(violation.total);
  if (violation.alcance === 'vinculacion') {
    return `La vinculación no alcanza su mínimo de ${minimo} h. Actualmente tiene ${total} h asignadas.`;
  }

  return `${violation.nombre} no alcanza su mínimo de ${minimo} h. Actualmente tiene ${total} h asignadas.`;
}

function activityViolation(
  node: ActivityTypeNode,
  byType: Map<number, number>,
): HoursLimitViolation | null {
  let childViolation: HoursLimitViolation | null = null;
  forNext(node.hijos, (child) => {
    if (childViolation) {
      return;
    }

    childViolation = activityViolation(child, byType);
  });
  if (childViolation) {
    return childViolation;
  }

  const maximo = parseLimit(node.maximoHoras);
  if (maximo == null) {
    return null;
  }

  const total = subtreeHours(node, byType);
  if (total <= maximo) {
    return null;
  }

  return {
    alcance: 'actividad',
    nombre: node.nombre?.trim() || 'Actividad',
    maximo,
    total,
  };
}

function findMinimumViolationInNode(
  node: ActivityTypeNode,
  hoursByType: Map<number, number>,
  detailTypeIds: Set<number>,
): HoursMinimumViolation | null {
  let childViolation: HoursMinimumViolation | null = null;
  forNext(node.hijos, (child) => {
    if (childViolation) {
      return;
    }

    childViolation = findMinimumViolationInNode(
      child,
      hoursByType,
      detailTypeIds,
    );
  });

  if (childViolation) {
    return childViolation;
  }

  const minimo = parseLimit(node.minimoHoras);

  if (minimo == null || !activitySubtreeHasDetails(node, detailTypeIds)) {
    return null;
  }

  const total = subtreeHours(node, hoursByType);

  if (total >= minimo) {
    return null;
  }

  return {
    alcance: 'actividad',
    nombre: node.nombre?.trim() || 'Actividad',
    minimo,
    total,
  };
}

function activitySubtreeHasDetails(node: ActivityTypeNode, detailTypeIds: Set<number>): boolean {
  if (detailTypeIds.has(node.id)) {
    return true;
  }

  let hasDetails = false;
  forNext(node.hijos, (child) => {
    if (hasDetails) {
      return;
    }

    hasDetails = activitySubtreeHasDetails(child, detailTypeIds);
  });

  return hasDetails;
}

function subtreeHours(node: ActivityTypeNode, byType: Map<number, number>): number {
  let total = byType.get(node.id) ?? 0;
  forNext(node.hijos, (child) => {
    total = roundHours(total + subtreeHours(child, byType));
  });
  return total;
}

function hoursByActivity(details: ProfessorLoadDetailItem[] | null | undefined): {
  byType: Map<number, number>;
  untyped: number;
} {
  const byType = new Map<number, number>();
  let untyped = 0;
  forNext(details, (detail) => {
    forNext(detail.detalles, (item) => {
      const hours = parseLimit(item.horas);
      if (hours == null || hours <= 0) {
        return;
      }

      const typeId = item.tipoActividad?.id;
      if (typeId == null) {
        untyped = roundHours(untyped + hours);
        return;
      }

      const current = byType.get(typeId) ?? 0;
      byType.set(typeId, roundHours(current + hours));
    });
  });
  return { byType, untyped };
}

function totalHours(buckets: { byType: Map<number, number>; untyped: number }): number {
  let total = buckets.untyped;
  forNext([...buckets.byType.values()], (hours) => {
    total = roundHours(total + hours);
  });
  return total;
}

function nearestHoursLimit(
  node: ActivityTypeNode,
  tree: ActivityTypeNode[] | null | undefined,
  field: 'minimoHoras' | 'maximoHoras',
): number | null {
  const own = parseLimit(node[field]);
  if (own != null) {
    return own;
  }

  const parent = findParent(node.id, tree, null);
  if (!parent) {
    return null;
  }

  return nearestHoursLimit(parent, tree, field);
}

function findParent(
  id: number,
  nodes: ActivityTypeNode[] | null | undefined,
  parent: ActivityTypeNode | null,
): ActivityTypeNode | null {
  let found: ActivityTypeNode | null = null;
  forNext(nodes, (node) => {
    if (found) {
      return;
    }

    if (node.id === id) {
      found = parent;
      return;
    }

    found = findParent(id, node.hijos, node);
  });
  return found;
}

function parseLimit(value: string | null | undefined): number | null {
  const raw = value?.trim() ?? '';
  if (!raw) {
    return null;
  }

  const parsed = Number(raw.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatHours(value: number): string {
  const rounded = roundHours(value);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}
