import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  OnInit,
  Output,
  TemplateRef,
  ViewChild,
  input,
  model,
} from '@angular/core';

import { Badge } from '../../../../../shared/ui/badge/badge';
import { DataTable } from '../../../../../shared/ui/data-table/data-table';
import { TooltipDirective } from '../../../../../shared/ui/tooltip/tooltip.directive';

import {
  DataTableActionEvent,
  DataTableColumn,
  DataTableRowAction,
  DataTableSearchEvent,
  DataTableSortDirection,
  DataTableSortEvent,
  DataTableToolbarActionEvent,
} from '../../../../../shared/ui/data-table/table.types';

import { StateItem } from '../../model/states.model';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';

@Component({
  selector: 'app-states-table',
  imports: [Badge, DataTable, TooltipDirective, Pagination],
  templateUrl: './states-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

export class StatesTable implements OnInit {

  @ViewChild('orderTpl', { static: true })
  orderTpl!: TemplateRef<unknown>;

  @ViewChild('nextStatesTpl', { static: true })
  nextStatesTpl!: TemplateRef<unknown>;

  states = input<StateItem[]>([]);

  selectedStateIds = model<string[]>([]);

  currentPage = input(0);
  pageSize = input(10);
  totalElements = input(0);
  totalPages = input(0);
  sortColumnId = input<string | null>(null);
  sortDirection = input<DataTableSortDirection | null>('asc');

  @Output() refreshStates = new EventEmitter<void>();

  @Output() pageChange = new EventEmitter<number>();
  
  @Output() pageSizeChange = new EventEmitter<number>();

  @Output() sortChange = new EventEmitter<DataTableSortEvent>();

  @Output() searchChange = new EventEmitter<DataTableSearchEvent<StateItem>>();

  @Output() addState = new EventEmitter<void>();

  @Output() editState = new EventEmitter<StateItem>();

  @Output() nextStates = new EventEmitter<StateItem>();

  @Output() deleteState = new EventEmitter<StateItem>();

  @Output() deleteAll = new EventEmitter<number[]>();

  readonly rowIdentity = (
      row: StateItem,
    ): string => String(row.id);

  columns: DataTableColumn<StateItem>[] = [];

  ngOnInit(): void {

    this.columns = [
      {
        id: 'orden',
        header: 'Orden',
        sortable: true,
        headerClassName: 'w-24 text-center',
        cellClassName: 'text-center',
        cell: (row) => row.orden?.trim() || '—',
        cellTemplate: this.orderTpl,
      },

      {
        id: 'nombre',
        header: 'Estado',
        sortable: true,
        allowHtml: true,

        cell: (row) => {

          const nombre = this.escapeHtml(
            row.nombre || '-',
          );

          const descripcion = this.escapeHtml(
            row.descripcion?.trim() || '',
          );

          if (!descripcion) {

            return `
              <div class="font-medium text-gray-900 dark:text-white">
                ${nombre}
              </div>
            `;
          }

          return `
            <div class="flex flex-col gap-0.5 max-w-md">
              <span class="font-medium text-gray-900 dark:text-white">
                ${nombre}
              </span>
              <span class="text-xs text-gray-500/80 dark:text-gray-400/80 line-clamp-2">
                ${descripcion}
              </span>
            </div>
          `;
        },
      },

      {
        id: 'estadosSiguientes',
        header: 'Estado siguiente',
        sortable: false,

        cell: (row) =>
          (row.estadosSiguientes ?? [])
            .map((estado) => estado.nombre)
            .join(', '),

        cellTemplate: this.nextStatesTpl,
      },

    ];

  }

  readonly rowActions: DataTableRowAction<StateItem>[] = [
    {
        id: 'edit',
        label: 'Editar',
        icon: 'pencil',
    },
    {
        id: 'nextStates',
        label: 'Estado siguiente',
        icon: 'paperAirplane',
    },
    {
        id: 'delete',
        label: 'Eliminar',
        icon: 'delete',
        className: 'text-red-500',
    },
  ];

  onToolbarAction(
    event: DataTableToolbarActionEvent<StateItem>,
  ): void {

    if (event.actionId === 'refresh') {
      this.refreshStates.emit();
      return;
    }

    if (event.actionId === 'add') {
      this.addState.emit();
      return;
    }

    if (event.actionId === 'deleteAll') {

      this.deleteAll.emit(
        event.selectedIds
          .map((id) => Number(id))
          .filter(
            (id) => Number.isFinite(id) && id > 0,
          ),
      );
    }
  }

onRowAction(
  event: DataTableActionEvent<StateItem>,
): void {

  if (event.actionId === 'edit') {
    this.editState.emit(event.row);
    return;
  }

  if (event.actionId === 'nextStates') {
    this.nextStates.emit(event.row);
    return;
  }

  if (event.actionId === 'delete') {
    this.deleteState.emit(event.row);
  }
}

  onSelectedIdsChange(
    keys: Array<string | number>,
  ): void {
    this.selectedStateIds.set(
      keys.map((key) => String(key)),
    );
  }


  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  readonly searchPredicate = (
    row: StateItem,
    searchTerm: string,
  ): boolean => {

    const term = searchTerm.toLowerCase().trim();

    return [

      row.nombre,

      row.descripcion,

      ...(row.estadosSiguientes ?? []).map(
        (estado) => estado.nombre,
      ),

    ].some(
      (value) =>
        (value ?? '').toLowerCase().includes(term),
    );

  };
}