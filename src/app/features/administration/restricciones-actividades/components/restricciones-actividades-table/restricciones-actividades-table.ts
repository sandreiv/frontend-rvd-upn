import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  input,
  model,
} from '@angular/core';
import { DataTable } from '../../../../../shared/ui/data-table/data-table';
import {
  DataTableActionEvent,
  DataTableColumn,
  DataTableRowAction,
  DataTableSearchEvent,
  DataTableSortDirection,
  DataTableSortEvent,
  DataTableToolbarActionEvent,
} from '../../../../../shared/ui/data-table/table.types';
import { RestriccionActividadItem } from '../../model/restricciones-actividades.model';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';

@Component({
  selector: 'app-restricciones-actividades-table',
  imports: [DataTable, Pagination],
  templateUrl:
    './restricciones-actividades-table.html',
  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class RestriccionesActividadesTable {
  items = input<RestriccionActividadItem[]>([]);
  selectedIds = model<string[]>([]);

  currentPage = input(0);
  pageSize = input(10);
  totalElements = input(0);
  totalPages = input(0);
  sortColumnId = input<string | null>(null);
  sortDirection = input<DataTableSortDirection | null>('asc');

  @Output()
  refreshItems =
    new EventEmitter<void>();
  
  @Output()
  pageChange = new EventEmitter<number>();
  
  @Output()
  pageSizeChange = new EventEmitter<number>();

  @Output()
  sortChange = new EventEmitter<DataTableSortEvent>();

  @Output()
  searchChange = new EventEmitter<DataTableSearchEvent<RestriccionActividadItem>>();

  @Output()
  addItem =
    new EventEmitter<void>();

  @Output()
  editItem =
    new EventEmitter<RestriccionActividadItem>();

  @Output()
  deleteItem =
    new EventEmitter<RestriccionActividadItem>();

  @Output()
  deleteAll =
    new EventEmitter<number[]>();

  readonly rowIdentity = (
    row: RestriccionActividadItem,
  ): string => String(row.id);

  readonly columns:
    DataTableColumn<RestriccionActividadItem>[] = [
      {
        id: 'tipoVinculacion',
        header: 'Tipo de vinculación',
        cell: (row) =>
          row.tipoVinculacion ?? '-',
      },
      {
        id: 'tipoActividad',
        header: 'Actividad',
        cell: (row) =>
          row.tipoActividad ?? '-',
      },
    ];

  readonly rowActions:
    DataTableRowAction<RestriccionActividadItem>[] = [
      {
        id: 'edit',
        label: 'Editar',
        icon: 'pencil',
      },
      {
        id: 'delete',
        label: 'Eliminar',
        icon: 'delete',
        className: 'text-red-500',
      },
    ];

  onToolbarAction(
    event:
      DataTableToolbarActionEvent<RestriccionActividadItem>,
  ): void {
    if (event.actionId === 'refresh') {
      this.refreshItems.emit();
      return;
    }

    if (event.actionId === 'add') {
      this.addItem.emit();
      return;
    }

    if (event.actionId === 'deleteAll') {
      this.deleteAll.emit(
        event.selectedIds
          .map((id) => Number(id))
          .filter((id) =>
            Number.isFinite(id),
          ),
      );
    }
  }

  onRowAction(
    event:
      DataTableActionEvent<RestriccionActividadItem>,
  ): void {
    if (event.actionId === 'edit') {
      this.editItem.emit(
        event.row,
      );
      return;
    }

    if (event.actionId === 'delete') {
      this.deleteItem.emit(
        event.row,
      );
    }
  }

  onSelectedIdsChange(
    keys: Array<string | number>,
  ): void {
    this.selectedIds.set(
      keys.map((key) =>
        String(key),
      ),
    );
  }
}
