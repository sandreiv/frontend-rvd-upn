import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { TreeTable } from '../../../../../shared/ui/tree-table/tree-table';
import {
  TreeTableActionEvent,
  TreeTableColumn,
  TreeTableRowAction,
} from '../../../../../shared/ui/tree-table/tree-table.types';
import {
  CoordinationItem,
  EMPTY_COORDINATION_VERIFICATION_SUMMARY,
} from '../../../professor-preload/model/coordination.model';
import {
  buildCoordinationRollupMap,
  filterCoordinationsWithPending,
  renderPendingProfessorsBadge,
  // renderTotalHoursBadge,
  // renderTotalLoadBadge,
  // renderTotalProfessorsBadge,
} from './coordination-tree-rollup.model';

const ACTION_ENTER_ID = 'enter';
const EMPTY_CELL_PLACEHOLDER = '-';
const DEFAULT_EMPTY_MESSAGE = 'No hay coordinaciones para mostrar.';
const EMPTY_PENDING_FILTER_MESSAGE =
  'No hay coordinaciones con docentes pendientes por verificar.';
const DEFAULT_SEARCH_PLACEHOLDER = 'Buscar coordinación o unidad...';
const DEFAULT_ACTION_LABEL = 'Ingresar';
const CENTER_COLUMN_CLASS = 'text-center whitespace-nowrap';
// const END_COLUMN_CLASS = 'text-end whitespace-nowrap';
const PENDING_FILTER_BASE_CLASS =
  'inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium shadow-theme-xs transition';
const PENDING_FILTER_ACTIVE_CLASS =
  'border-warning-300 bg-warning-50 text-warning-700 hover:bg-warning-100/80 dark:border-warning-500/40 dark:bg-warning-500/15 dark:text-warning-300 dark:hover:bg-warning-500/25';
const PENDING_FILTER_INACTIVE_CLASS =
  'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700';

@Component({
  selector: 'app-coordination-tree-table',
  imports: [TreeTable],
  templateUrl: './coordination-tree-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinationTreeTable {
  readonly coordinations = input<CoordinationItem[]>([]);
  readonly emptyMessage = input(DEFAULT_EMPTY_MESSAGE);
  readonly searchPlaceholder = input(DEFAULT_SEARCH_PLACEHOLDER);
  readonly actionLabel = input(DEFAULT_ACTION_LABEL);
  readonly defaultExpanded = input(true);
  readonly showVerificationMetrics = input(true);
  readonly showPendingFilter = input(false);

  readonly onlyPending = signal(false);

  readonly enterCoordination = output<CoordinationItem>();
  readonly refreshCoordination = output<void>();

  readonly idKey = (row: CoordinationItem): number => row.id;
  readonly parentIdKey = (row: CoordinationItem): number | null =>
    row.idCoordinacionPadre;

  readonly rollupByCoordinationId = computed(() =>
    buildCoordinationRollupMap(this.coordinations()),
  );

  readonly displayedCoordinations = computed<CoordinationItem[]>(() => {
    const items = this.coordinations();
    if (!this.showPendingFilter() || !this.onlyPending()) {
      return items;
    }

    return filterCoordinationsWithPending(items, this.rollupByCoordinationId());
  });

  readonly resolvedEmptyMessage = computed(() => {
    if (
      this.showPendingFilter() &&
      this.onlyPending() &&
      this.coordinations().length > 0 &&
      this.displayedCoordinations().length === 0
    ) {
      return EMPTY_PENDING_FILTER_MESSAGE;
    }

    return this.emptyMessage();
  });

  readonly pendingFilterButtonClass = computed(() =>
    `${PENDING_FILTER_BASE_CLASS} ${
      this.onlyPending()
        ? PENDING_FILTER_ACTIVE_CLASS
        : PENDING_FILTER_INACTIVE_CLASS
    }`,
  );

  readonly columns = computed<TreeTableColumn<CoordinationItem>[]>(() => {
    const baseColumns: TreeTableColumn<CoordinationItem>[] = [
      {
        id: 'coordinacion',
        header: 'Coordinación',
        cell: (row) => row.unidadArea || row.nombre || EMPTY_CELL_PLACEHOLDER,
        formatAsSentence: true,
      },
      {
        id: 'unidadRegional',
        header: 'Unidad regional',
        cell: (row) => row.unidadRegional || EMPTY_CELL_PLACEHOLDER,
        formatAsSentence: true,
      },
    ];

    if (!this.showVerificationMetrics()) {
      return baseColumns;
    }

    const rollup = this.rollupByCoordinationId();
    const resolveSummary = (row: CoordinationItem) =>
      rollup.get(row.id) ??
      row.resumenVerificacion ??
      EMPTY_COORDINATION_VERIFICATION_SUMMARY;

    return [
      ...baseColumns,
      {
        id: 'porVerificar',
        header: 'Por verificar',
        cell: (row) =>
          renderPendingProfessorsBadge(resolveSummary(row).docentesPendientes),
        allowHtml: true,
        headerClassName: CENTER_COLUMN_CLASS,
        cellClassName: CENTER_COLUMN_CLASS,
      },
      /*
      {
        id: 'totalDocentes',
        header: 'Total docentes',
        cell: (row) =>
          renderTotalProfessorsBadge(resolveSummary(row).totalDocentes),
        allowHtml: true,
        headerClassName: CENTER_COLUMN_CLASS,
        cellClassName: CENTER_COLUMN_CLASS,
      },
      {
        id: 'totalHoras',
        header: 'Horas',
        cell: (row) => renderTotalHoursBadge(resolveSummary(row).totalHoras),
        allowHtml: true,
        headerClassName: CENTER_COLUMN_CLASS,
        cellClassName: CENTER_COLUMN_CLASS,
      },
      {
        id: 'totalCarga',
        header: 'Total carga',
        cell: (row) => renderTotalLoadBadge(resolveSummary(row).totalCarga),
        allowHtml: true,
        headerClassName: END_COLUMN_CLASS,
        cellClassName: END_COLUMN_CLASS,
      },
      */
    ];
  });

  readonly rowActions = computed<TreeTableRowAction<CoordinationItem>[]>(() => [
    {
      id: ACTION_ENTER_ID,
      label: this.actionLabel(),
      icon: 'eye',
      iconOnly: true,
      tooltip: (row) =>
        `${this.actionLabel()} a ${row.unidadArea || row.nombre || EMPTY_CELL_PLACEHOLDER}`,
    },
  ]);

  toggleOnlyPending(): void {
    this.onlyPending.update((current) => !current);
  }

  onTreeAction(event: TreeTableActionEvent<CoordinationItem>): void {
    if (event.actionId === ACTION_ENTER_ID) {
      this.enterCoordination.emit(event.row);
    }
  }
}
