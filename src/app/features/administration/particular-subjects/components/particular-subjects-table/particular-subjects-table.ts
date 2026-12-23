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
  ParticularSubjectItem,
} from '../../model/particular-subjects.model';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';

@Component({
  selector: 'app-particular-subjects-table',
  standalone: true,
  imports: [DataTable, Pagination],
  templateUrl: './particular-subjects-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticularSubjectsTable {

  items = input<ParticularSubjectItem[]>([]);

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
  searchChange = new EventEmitter<DataTableSearchEvent<ParticularSubjectItem>>();

  @Output()
  addItem = new EventEmitter<void>();

  @Output()
  editItem = new EventEmitter<ParticularSubjectItem>();

  @Output()
  deleteItem = new EventEmitter<ParticularSubjectItem>();

  @Output()
  deleteAll = new EventEmitter<number[]>();

  /**
   * Identificador de cada registro.
   */
  readonly rowIdentity = (
    row: ParticularSubjectItem,
  ): string => String(row.id);

  /**
   * Columnas de la tabla.
   */
  readonly columns: DataTableColumn<ParticularSubjectItem>[] = [

    {
      id: 'materia',
      header: 'Materia',
      allowHtml: true,

      cell: (row) => `
        <div class="flex flex-col gap-0.5">

          <span class="font-medium text-gray-800 dark:text-gray-200">
            ${this.escapeHtml(
              row.nombreMateria || 'Materia no disponible'
            )}
          </span>

          <span class="text-xs text-gray-500 dark:text-gray-400">
            Código: ${this.escapeHtml(row.codigoMateria)}
          </span>

        </div>
      `,

      sortValue: (row) => row.nombreMateria ?? '',
    },

    {
      id: 'programa',
      header: 'Programa',
      cell: (row) => row.nombrePrograma || '—',
    },

    {
      id: 'tipoMateria',
      header: 'Tipo de materia',
      allowHtml: true,

      cell: (row) => `
        <span class="institutional-badge px-2.5 py-1">
          ${this.escapeHtml(
            row.descripcionTipoMateria ||
            row.tipoMateria ||
            '—',
          )}
        </span>
      `,

      sortValue: (row) =>
        row.descripcionTipoMateria ?? row.tipoMateria ?? '',
    },

    {
      id: 'docentesXgrupo',
      header: 'Docentes por grupo',
      sortable: false,

      cell: (row) =>
        row.docentesXgrupo == null
          ? '—'
          : String(row.docentesXgrupo),

      sortValue: (row) => row.docentesXgrupo,
    },

  ];

  /**
   * Búsqueda personalizada para toda la tabla.
   */
  readonly searchPredicate = (
    row: ParticularSubjectItem,
    search: string,
  ): boolean => {

    const searchableValues = [

      row.nombreMateria,

      row.codigoMateria,

      row.nombrePrograma,

      row.idPrograma,

      row.tipoMateria,

      row.descripcionTipoMateria,

      row.docentesXgrupo,

    ];

    const normalizedSearch = this.normalize(search);

    return searchableValues.some((value) =>
      this.normalize(value).includes(normalizedSearch),
    );
  };

  /**
   * Acciones individuales.
   */
  readonly rowActions: DataTableRowAction<ParticularSubjectItem>[] = [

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

  /**
   * Acciones de la barra de herramientas.
   */
  onToolbarAction(
    event: DataTableToolbarActionEvent<ParticularSubjectItem>,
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

        event.selectedRowKeys
          .map((id) => Number(id))
          .filter(
            (id) => Number.isSafeInteger(id) && id > 0,
          ),

      );
    }
  }

  /**
   * Acciones individuales de cada registro.
   */
  onRowAction(
    event: DataTableActionEvent<ParticularSubjectItem>,
  ): void {

    if (event.actionId === 'edit') {

      this.editItem.emit(event.row);

      return;
    }

    if (event.actionId === 'delete') {

      this.deleteItem.emit(event.row);
    }
  }

  /**
   * Actualizar selección de registros.
   */
  onSelectedIdsChange(
    keys: Array<string | number>,
  ): void {

    this.selectedIds.set(
      keys.map((key) => String(key)),
    );
  }

  /**
   * Normalizar valores para las búsquedas.
   */
  private normalize(value: unknown): string {

    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  /**
   * Escapar contenido HTML.
   */
  private escapeHtml(value: unknown): string {

    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

}