import { ProfessorLoadState } from '../../professor-preload/model/professor-load.model';

export interface ReviewSupportDocumentsRequest {
  idEstado: number;
  idEstadoDestino: number;
  idsDocumentosAprobados: number[];
  comentario: string | null;
  observacionesDocumentos: {
    idDocumento: number;
    observacion: string;
  }[];
}

export interface ReviewStateAction {
  state: ProfessorLoadState;
  id: number;
  label: string;
  isRejection: boolean;
  variant: 'primary' | 'error';
  disabled: boolean;
}

export interface ReviewActionContext {
  estadosSiguientes: readonly ProfessorLoadState[];
  currentOrder: string | null | undefined;
  ready: boolean;
  unselectedCount: number;
  missingApprovedCount: number;
  missingNotes: number;
}

const DEFAULT_ACTION_LABEL = 'Continuar';
const RADIX_DECIMAL = 10;

export function parseStateOrder(
  orden: string | null | undefined,
): number | null {
  if (orden == null || !orden.trim()) {
    return null;
  }

  const parsed = Number.parseInt(orden.trim(), RADIX_DECIMAL);

  return Number.isNaN(parsed) ? null : parsed;
}

export function isBackwardTransition(
  currentOrder: string | null | undefined,
  destinationOrder: string | null | undefined,
): boolean {
  const actual = parseStateOrder(currentOrder);
  const destino = parseStateOrder(destinationOrder);

  return actual !== null && destino !== null && destino < actual;
}

export function buildReviewStateActions(
  context: ReviewActionContext,
): ReviewStateAction[] {

  return context.estadosSiguientes
    .filter(
      (state): state is ProfessorLoadState & { id: number } =>
        state.id !== null,
    )
    .map(state => {

      const isRejection = isBackwardTransition(
        context.currentOrder,
        state.orden,
      );

      const canExecute = context.ready
        ? isRejection
          ? context.missingNotes === 0 &&
            (
              context.unselectedCount > 0 ||
              context.missingApprovedCount > 0
            )
          : context.unselectedCount === 0 &&
            context.missingApprovedCount === 0
        : false;

      return {
        state,
        id: state.id,
        label:
          state.nombre?.trim() ||
          state.descripcion?.trim() ||
          DEFAULT_ACTION_LABEL,
        isRejection,
        variant: isRejection
          ? ('error' as const)
          : ('primary' as const),
        disabled: !canExecute,
      };
    })
    .sort(
      (a, b) =>
        Number(b.isRejection) - Number(a.isRejection),
    );
}

export function buildReviewActionHint(params: {
  unselectedCount: number;
  missingApprovedCount: number;
  missingNotes: number;
}): string | null {

  const hasPendingIssues =
    params.unselectedCount > 0 ||
    params.missingApprovedCount > 0;

  if (params.missingNotes > 0) {
    return params.missingNotes === 1
      ? 'Falta una observación para rechazar.'
      : `Faltan ${params.missingNotes} observaciones para rechazar.`;
  }

  if (!hasPendingIssues) {
    return 'Documentación lista para verificar.';
  }

  return params.unselectedCount === 0
    ? 'Faltan requisitos obligatorios. Puede indicarlos en el comentario de la transición.'
    : 'Los archivos que se devolverán ya tienen observación.';
}

export function buildReviewConfirmationMessage(
  action: ReviewStateAction,
  approvedCount: number,
  rejectedCount: number,
): string {

  if (action.isRejection) {

    const detail =
      rejectedCount > 0
        ? `Se aprobarán ${approvedCount} documento(s) y se rechazarán ${rejectedCount} documento(s). `
        : '';

    return `${detail}La carga pasará al estado «${action.label}».`;
  }

  const detail =
    approvedCount > 0
      ? `Se aprobarán ${approvedCount} documento(s) en revisión. `
      : '';

  return `${detail}La carga pasará al estado «${action.label}».`;
}