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

import { isProcessProfile, ProfileItem } from '../../model/profiles.model';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';

const EMPTY_CELL_PLACEHOLDER = '-';
const PROCESS_TYPE_LABEL = 'Proceso';
const USER_TYPE_LABEL = 'Perfil';

@Component({
  selector: 'app-profiles-table',
  standalone: true,
  imports: [DataTable, Pagination],
  templateUrl: './profiles-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilesTable {

  profiles = input<ProfileItem[]>([]);

  selectedProfileIds = model<string[]>([]);

  currentPage = input(0);
  pageSize = input(10);
  totalElements = input(0);
  totalPages = input(0);
  sortColumnId = input<string | null>(null);
  sortDirection = input<DataTableSortDirection | null>('asc');

  @Output() refreshProfiles = new EventEmitter<void>();

  @Output() pageChange = new EventEmitter<number>();

  @Output() pageSizeChange = new EventEmitter<number>();

  @Output() sortChange = new EventEmitter<DataTableSortEvent>();

  @Output() searchChange = new EventEmitter<DataTableSearchEvent<ProfileItem>>();

  @Output() addProfile = new EventEmitter<void>();

  @Output() editProfile = new EventEmitter<ProfileItem>();

  @Output() relateStates = new EventEmitter<ProfileItem>();

  @Output() relatePersons = new EventEmitter<ProfileItem>();

  @Output() deleteProfile = new EventEmitter<ProfileItem>();

  @Output() deleteAll = new EventEmitter<number[]>();

  readonly rowIdentity = (
    row: ProfileItem,
  ): string => String(row.id);

  /**
   * Columnas visibles en la tabla.
   */
  readonly columns: DataTableColumn<ProfileItem>[] = [
    {
      id: 'nombre',
      header: 'Nombre',
      cell: (row) => row.nombre || EMPTY_CELL_PLACEHOLDER,
      formatAsSentence: true,
    },
    {
      id: 'codigo',
      header: 'Código',
      cell: (row) => row.codigo?.trim() || EMPTY_CELL_PLACEHOLDER,
    },
    {
      id: 'esProceso',
      header: 'Tipo',
      cell: (row) =>
        isProcessProfile(row) ? PROCESS_TYPE_LABEL : USER_TYPE_LABEL,
    },
    {
      id: 'proceso',
      header: 'Procesos',
      cell: (row) => row.proceso?.trim() || EMPTY_CELL_PLACEHOLDER,
    },
    {
      id: 'descripcion',
      header: 'Descripción',
      cell: (row) => row.descripcion || EMPTY_CELL_PLACEHOLDER,
      formatAsSentence: true,
    },
  ];

  /**
   * Acciones individuales.
   */
  readonly rowActions: DataTableRowAction<ProfileItem>[] = [
    {
      id: 'edit',
      label: 'Editar',
      icon: 'pencil',
    },
    {
      id: 'relateStates',
      label: 'Relacionar estados',
      icon: 'adjustmentsHorizontal',
    },
    {
      id: 'relatePersons',
      label: 'Relacionar personas',
      icon: 'userCircle',
      visible: (row) => !isProcessProfile(row),
    },
    {
      id: 'delete',
      label: 'Eliminar',
      icon: 'delete',
      className: 'text-red-500',
      visible: (row) => !isProcessProfile(row),
    },
  ];

  /**
   * Acciones de la barra de herramientas.
   */
  onToolbarAction(
    event: DataTableToolbarActionEvent<ProfileItem>,
  ): void {

    if (event.actionId === 'refresh') {

      this.refreshProfiles.emit();

      return;
    }

    if (event.actionId === 'add') {

      this.addProfile.emit();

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

  /**
   * Acciones del menú individual.
   */
  onRowAction(
    event: DataTableActionEvent<ProfileItem>,
    ): void {

    if (event.actionId === 'edit') {

        this.editProfile.emit(event.row);

        return;
    }

    if (event.actionId === 'relateStates') {

        this.relateStates.emit(event.row);

        return;
    }

    if (event.actionId === 'relatePersons') {

        this.relatePersons.emit(event.row);

        return;
    }

    if (event.actionId === 'delete') {

        this.deleteProfile.emit(event.row);
    }
   }

  /**
   * Actualizar los perfiles seleccionados.
   */
  onSelectedIdsChange(
    keys: Array<string | number>,
  ): void {

    this.selectedProfileIds.set(
      keys.map((key) => String(key)),
    );
  }

}