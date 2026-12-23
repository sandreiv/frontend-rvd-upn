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
  LinkageTypeTableItem,
} from '../../model/linkage-types.model';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';

@Component({
  selector: 'app-linkage-types-table',
  standalone: true,
  imports: [DataTable, Pagination],
  templateUrl: './linkage-types-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkageTypesTable {

  items = input<LinkageTypeTableItem[]>([]);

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
  searchChange = new EventEmitter<DataTableSearchEvent<LinkageTypeTableItem>>();

  @Output()
  addItem = new EventEmitter<void>();

  @Output()
  editItem = new EventEmitter<LinkageTypeTableItem>();

  @Output()
  deleteItem = new EventEmitter<LinkageTypeTableItem>();

  @Output()
  deleteAll = new EventEmitter<number[]>();


  /**
   * Identificador de cada registro.
   */

  readonly rowIdentity = (
    row: LinkageTypeTableItem,
  ): string => String(row.id);


  /**
   * Columnas de la tabla.
   */

  readonly columns: DataTableColumn<LinkageTypeTableItem>[] = [

    {
      id: 'clasificacionDocente',
      header: 'Clasificación docente',

      cell: (row) =>
        row.descripcionClasificacionDocente || '—',

      sortValue: (row) =>
        row.descripcionClasificacionDocente ?? '',
    },

    {
      id: 'dedicacionDocente',
      header: 'Dedicación docente',

      cell: (row) =>
        row.descripcionDedicacionDocente || '—',

      sortValue: (row) =>
        row.descripcionDedicacionDocente ?? '',
    },

    {
      id: 'tipoContrato',
      header: 'Tipo de contrato',
      allowHtml: true,

      cell: (row) => `
        <span class="institutional-badge px-2.5 py-1">
          ${this.escapeHtml(
            row.descripcionTipoContrato ||
            row.tipoContrato ||
            '—',
          )}
        </span>
      `,

      sortValue: (row) =>
        row.descripcionTipoContrato ??
        row.tipoContrato ??
        '',
    },

    {
      id: 'formaPago',
      header: 'Forma de pago',
      allowHtml: true,

      cell: (row) => `
        <span class="institutional-badge px-2.5 py-1">
          ${this.escapeHtml(
            row.descripcionFormaPago ||
            row.formaPago ||
            '—',
          )}
        </span>
      `,

      sortValue: (row) =>
        row.descripcionFormaPago ??
        row.formaPago ??
        '',
    },

    {
      id: 'tipoHoras',
      header: 'Tipo de horas',
      allowHtml: true,

      cell: (row) => `
        <span class="institutional-badge px-2.5 py-1">
          ${this.escapeHtml(
            row.descripcionTipoHoras ||
            row.tipoHoras ||
            '—',
          )}
        </span>
      `,

      sortValue: (row) =>
        row.descripcionTipoHoras ??
        row.tipoHoras ??
        '',
    },

    {
      id: 'minimo',
      header: 'Horas mínimas',
      sortable: false,

      cell: (row) =>
        this.displayHours(row.minimo),

      sortValue: (row) =>
        this.parseHours(row.minimo),
    },

    {
      id: 'maximo',
      header: 'Horas máximas',
      sortable: false,

      cell: (row) =>
        this.displayHours(row.maximo),

      sortValue: (row) =>
        this.parseHours(row.maximo),
    },

    {
      id: 'esPlanta',
      header: 'Es de planta',
      allowHtml: true,

      cell: (row) =>
        this.renderPlantBadge(row.esPlanta),

      sortValue: (row) =>
        row.esPlanta,
    },

    {
      id: 'esMedioTiempo',
      header: 'Medio tiempo',
      allowHtml: true,

      cell: (row) =>
        this.renderPlantBadge(row.esMedioTiempo ?? 0),

      sortValue: (row) =>
        row.esMedioTiempo ?? 0,
    },

  ];


  /**
   * Búsqueda personalizada para toda la tabla.
   */

  readonly searchPredicate = (
    row: LinkageTypeTableItem,
    search: string,
  ): boolean => {

    const searchableValues = [

      row.id,

      row.descripcionClasificacionDocente,

      row.descripcionDedicacionDocente,

      row.tipoContrato,

      row.descripcionTipoContrato,

      row.formaPago,

      row.descripcionFormaPago,

      row.tipoHoras,

      row.descripcionTipoHoras,

      row.minimo,

      row.maximo,

      this.getPlantLabel(row.esPlanta),

      this.getPlantLabel(row.esMedioTiempo ?? 0),

    ];

    const normalizedSearch =
      this.normalize(search);

    return searchableValues.some((value) =>
      this.normalize(value).includes(normalizedSearch),
    );
  };


  /**
   * Acciones individuales.
   */

  readonly rowActions: DataTableRowAction<LinkageTypeTableItem>[] = [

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
    event: DataTableToolbarActionEvent<LinkageTypeTableItem>,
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
    event: DataTableActionEvent<LinkageTypeTableItem>,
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
   * Mostrar cantidad de horas.
   */

  private displayHours(
    value: unknown,
  ): string {

    if (
      value == null ||
      String(value).trim() === ''
    ) {

      return '—';
    }

    return String(value).trim();
  }


  /**
   * Convertir horas para ordenamiento numérico.
   */

  private parseHours(
    value: unknown,
  ): number | null {

    if (
      value == null ||
      String(value).trim() === ''
    ) {

      return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed)
      ? parsed
      : null;
  }


  /**
   * Obtener descripción del indicador de planta.
   */

  private getPlantLabel(
    value: unknown,
  ): string {

    if (value === 1 || value === '1') {

      return 'Sí';
    }

    if (value === 0 || value === '0') {

      return 'No';
    }

    return '—';
  }


  /**
   * Renderizar indicador de planta.
   */

  private renderPlantBadge(
    value: unknown,
  ): string {

    const label = this.getPlantLabel(value);

    if (label === 'Sí') {

      return `
        <span class="inline-flex items-center rounded-full
                     bg-green-100 px-2.5 py-1
                     text-xs font-medium text-green-700
                     dark:bg-green-500/15 dark:text-green-400">
          Sí
        </span>
      `;
    }

    if (label === 'No') {

      return `
        <span class="inline-flex items-center rounded-full
                     bg-gray-100 px-2.5 py-1
                     text-xs font-medium text-gray-600
                     dark:bg-gray-700 dark:text-gray-300">
          No
        </span>
      `;
    }

    return '—';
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