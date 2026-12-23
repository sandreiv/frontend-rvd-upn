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
import {
  VinculacionActividadItem,
  formatEstado,
} from '../../model/vinculacion-actividades.model';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';

@Component({
  selector: 'app-vinculacion-actividades-table',
  imports: [DataTable, Pagination],
  templateUrl:
    './vinculacion-actividades-table.html',
  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class VinculacionActividadesTable {
  items = input<VinculacionActividadItem[]>([]);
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
  searchChange = new EventEmitter<DataTableSearchEvent<VinculacionActividadItem>>();

  @Output()
  addItem =
    new EventEmitter<void>();

  @Output()
  editItem =
    new EventEmitter<VinculacionActividadItem>();

  @Output()
  deleteItem =
    new EventEmitter<VinculacionActividadItem>();

  @Output()
  deleteAll =
    new EventEmitter<number[]>();

  readonly rowIdentity = (
    row: VinculacionActividadItem,
  ): string => String(row.id);

  readonly columns:
    DataTableColumn<VinculacionActividadItem>[] = [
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
      {
        id: 'minimoHoras',
        header: 'Mín. horas',
        sortable: false,
        cell: (row) =>
          this.formatHoras(
            row.minimoHoras,
          ),
      },
      {
        id: 'maximoHoras',
        header: 'Máx. horas',
        sortable: false,
        cell: (row) =>
          this.formatHoras(
            row.maximoHoras,
          ),
      },
      {
        id: 'estado',
        header: 'Estado',
        cell: (row) =>
          formatEstado(
            row.estado,
          ),
      },
    ];

  readonly rowActions:
    DataTableRowAction<VinculacionActividadItem>[] = [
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
      DataTableToolbarActionEvent<VinculacionActividadItem>,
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
      DataTableActionEvent<VinculacionActividadItem>,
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

  private formatHoras(
    value: string | null | undefined,
  ): string {
    return value == null || value === ''
      ? '-'
      : value;
  }
}
