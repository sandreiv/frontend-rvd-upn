import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { TreeTable } from '../../../../../shared/ui/tree-table/tree-table';
import {
  TreeTableActionEvent,
  TreeTableColumn,
  TreeTableRowAction,
} from '../../../../../shared/ui/tree-table/tree-table.types';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';

const ACTION_ENTER_ID = 'enter';
const EMPTY_CELL_PLACEHOLDER = '-';
const DEFAULT_EMPTY_MESSAGE = 'No hay coordinaciones para mostrar.';
const DEFAULT_SEARCH_PLACEHOLDER = 'Buscar coordinación o unidad...';
const DEFAULT_ACTION_LABEL = 'Ingresar';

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

  readonly enterCoordination = output<CoordinationItem>();
  readonly refreshCoordination = output<void>();

  readonly idKey = (row: CoordinationItem): number => row.id;
  readonly parentIdKey = (row: CoordinationItem): number | null =>
    row.idCoordinacionPadre;

  readonly columns: TreeTableColumn<CoordinationItem>[] = [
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
    {
      id: 'esAcademica',
      header: 'Es académica',
      cell: (row) => row.esAcademica || EMPTY_CELL_PLACEHOLDER,
    },
    {
      id: 'periodoUniversidad',
      header: 'Periodo',
      cell: (row) => row.periodoUniversidad || EMPTY_CELL_PLACEHOLDER,
    },
  ];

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

  onTreeAction(event: TreeTableActionEvent<CoordinationItem>): void {
    if (event.actionId === ACTION_ENTER_ID) {
      this.enterCoordination.emit(event.row);
    }
  }
}
