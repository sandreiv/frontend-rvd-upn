import { ChangeDetectionStrategy, Component, EventEmitter, input, model, Output } from "@angular/core";
import { CategoryPointsItem } from "../../model/category-points.model";
import { DataTableActionEvent, DataTableColumn, DataTableRowAction, DataTableToolbarActionEvent } from "../../../../../shared/ui/data-table/table.types";
import { DataTable } from "../../../../../shared/ui/data-table/data-table";

@Component({
  selector: 'app-category-points-table',
  imports: [DataTable],
  templateUrl: './category-points-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryPointsTable {

  items = input<CategoryPointsItem[]>([]);
  selectedIds = model<string[]>([]);

  @Output()
  refreshItems = new EventEmitter<void>();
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
      cell: (row) => row.puntos || '-'
    },
    {
      id: 'valorPunto',
      header: 'Valor del punto',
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