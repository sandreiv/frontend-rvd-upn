import { ChangeDetectionStrategy, Component, EventEmitter, input, model, Output } from "@angular/core";
import { CategoryPointsItem } from "../../model/category-points.model";
import { DataTableActionEvent, DataTableColumn, DataTableRowAction, DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent, DataTableToolbarActionEvent } from "../../../../../shared/ui/data-table/table.types";
import { DataTable } from "../../../../../shared/ui/data-table/data-table";
import { Pagination } from "../../../../../shared/ui/pagination/pagination";

@Component({
  selector: 'app-category-points-table',
  imports: [DataTable, Pagination],
  templateUrl: './category-points-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryPointsTable {

  items = input<CategoryPointsItem[]>([]);
  selectedIds = model<string[]>([]);

  currentPage = input(0);
  pageSize = input(10);
  totalElements = input(0);
  totalPages = input(0);
  sortColumnId = input<string | null>(null);
  sortDirection = input<DataTableSortDirection | null>('asc');

  @Output()
  refreshItems = new EventEmitter<void>();
  @Output()
  pageChange = new EventEmitter<number>();
  @Output()
  pageSizeChange = new EventEmitter<number>();
  @Output()
  sortChange = new EventEmitter<DataTableSortEvent>();
  @Output()
  searchChange = new EventEmitter<DataTableSearchEvent<CategoryPointsItem>>();
  @Output()
  addItem = new EventEmitter<void>();
  @Output()
  editItem = new EventEmitter<CategoryPointsItem>();
  @Output()
  deleteItem = new EventEmitter<CategoryPointsItem>();
  @Output()
  deleteAll = new EventEmitter<number[]>();

  readonly rowIdentity = (row: CategoryPointsItem): string => String(row.id);

  readonly columns: DataTableColumn<CategoryPointsItem>[] = [
    {
      id: 'nivelEducativo',
      header: 'Nivel educativo',
      cell: (row) => row.nivelEducativo || '-',
      formatAsSentence: true
    },
    {
      id: 'categoriaCatedratico',
      header: 'Categoría catedrático',
      cell: (row) => row.categoriaCatedratico || '-',
      formatAsSentence: true
    },
    {
      id: 'puntos',
      header: 'Puntos',
      sortable: false,
      cell: (row) => row.puntos || '-'
    },
    {
      id: 'valorPunto',
      header: 'Valor del punto',
      sortable: false,
      cell: (row) => row.valorPunto || '-'
    },
    {
      id: 'estado',
      header: 'Estado',
      cell: (row) => this.formatYesNo(row.estado)
    }
  ]

  readonly rowActions: DataTableRowAction<CategoryPointsItem>[] = [
    {
      id: 'edit',
      label: 'Editar',
      icon: 'pencil'
    },
    {
      id: 'delete',
      label: 'Eliminar',
      icon: 'delete',
      className: 'text-red-500'
    }
  ]

  onToolBarAction(event: DataTableToolbarActionEvent<CategoryPointsItem>): void {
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
          .filter((id) => Number.isFinite(id))
      );
    }
  }
  
  onRowAction(event: DataTableActionEvent<CategoryPointsItem>): void {
    if (event.actionId === 'edit') {
      this.editItem.emit(event.row);
      return;
    }
    if (event.actionId === 'delete') {
      this.deleteItem.emit(event.row);
    }
  }

  onSelectedIdsChange(keys: Array<string|number>): void {
    this.selectedIds.set(
      keys.map((key) => String(key))
    )
  }


  private formatYesNo(value: string|null): string {
    const normalized = String(value ?? '').trim().toUpperCase();

    return normalized === '1' || normalized === 'S' || normalized === 'SI' || normalized === 'TRUE'
      ? 'Sí'
      : 'No'
  }
}