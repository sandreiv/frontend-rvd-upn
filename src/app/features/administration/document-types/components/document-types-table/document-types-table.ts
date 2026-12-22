import { ChangeDetectionStrategy, Component, EventEmitter, input, model, Output } from "@angular/core";
import { DocumentTypesItem } from "../../model/document-types.model";
import { DataTableActionEvent, DataTableColumn, DataTableRowAction, DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent, DataTableToolbarActionEvent } from "../../../../../shared/ui/data-table/table.types";
import { DataTable } from "../../../../../shared/ui/data-table/data-table";
import { Pagination } from "../../../../../shared/ui/pagination/pagination";

@Component({
  selector: 'app-document-types-table',
  imports: [DataTable, Pagination],
  templateUrl: './document-types-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentTypesTable {

  items = input<DocumentTypesItem[]>([]);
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
  searchChange = new EventEmitter<DataTableSearchEvent<DocumentTypesItem>>();
  @Output()
  addItem = new EventEmitter<void>();
  @Output()
  editItem = new EventEmitter<DocumentTypesItem>();
  @Output()
  deleteItem = new EventEmitter<DocumentTypesItem>();
  @Output()
  deleteAll = new EventEmitter<number[]>();

  readonly rowIdentity = (row: DocumentTypesItem): string => String(row.id);

  readonly columns: DataTableColumn<DocumentTypesItem>[] = [
    {
      id: 'nombre',
      header: 'Nombre',
      cell: (row) => row.nombre || '-',
      formatAsSentence: true
    },
    {
      id: 'descripcion',
      header: 'Descripción',
      cell: (row) => row.descripcion || '-',
      formatAsSentence: true
    },
    {
      id: 'esObligatorio',
      header: 'Es obligatorio',
      cell: (row) => this.formatYesNo(row.esObligatorio)
    },
    {
      id: 'estado',
      header: 'Estado',
      allowHtml: true,
      cell: (row) => this.formatStatusBadge(row.estado)
    }
  ];

  private formatStatusBadge(value: string): string {
    const normalized = String(value ?? '').trim().toUpperCase();

    const isActive =
      normalized === '1' ||
      normalized === 'ACTIVO' ||
      normalized === 'A';

    if (isActive) {
      return `
        <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20">
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
          Activo
        </span>
      `;
    }

    return `
      <span class="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 border border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20">
        <span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
        Inactivo
      </span>
    `;
  }

  readonly rowActions: DataTableRowAction<DocumentTypesItem>[] = [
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

  onToolbarAction(event: DataTableToolbarActionEvent<DocumentTypesItem>): void {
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

  onRowAction(event: DataTableActionEvent<DocumentTypesItem>): void {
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