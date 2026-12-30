import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Output,
  TemplateRef,
  computed,
  input,
  model,
  viewChild,
} from '@angular/core';

import { Badge } from '../../../../../shared/ui/badge/badge';
import { DataTable } from '../../../../../shared/ui/data-table/data-table';
import { Pagination } from '../../../../../shared/ui/pagination/pagination';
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
  ProfileCodeOption,
  ProfileItem,
  isProcessProfile,
  parseProfileProcessCodes,
} from '../../model/profiles.model';

const EMPTY_CELL_PLACEHOLDER = '—';
const PROCESS_TYPE_LABEL = 'Proceso';
const USER_TYPE_LABEL = 'Perfil';
const LEGACY_CODE_HINT = 'Actualizar';

interface ProfileCellContext {
  $implicit: ProfileItem;
  row: ProfileItem;
}

@Component({
  selector: 'app-profiles-table',
  standalone: true,
  imports: [Badge, DataTable, Pagination],
  templateUrl: './profiles-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilesTable {
  private readonly profileCellTemplate =
    viewChild<TemplateRef<ProfileCellContext>>('profileCellTemplate');
  private readonly codeCellTemplate =
    viewChild<TemplateRef<ProfileCellContext>>('codeCellTemplate');
  private readonly typeCellTemplate =
    viewChild<TemplateRef<ProfileCellContext>>('typeCellTemplate');

  profiles = input<ProfileItem[]>([]);
  availableCodes = input<ProfileCodeOption[]>([]);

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

  readonly emptyPlaceholder = EMPTY_CELL_PLACEHOLDER;
  readonly processTypeLabel = PROCESS_TYPE_LABEL;
  readonly userTypeLabel = USER_TYPE_LABEL;
  readonly legacyCodeHint = LEGACY_CODE_HINT;

  readonly rowIdentity = (row: ProfileItem): string => String(row.id);

  readonly catalogCodeSet = computed<ReadonlySet<string>>(
    () =>
      new Set(
        this.availableCodes()
          .map((item) => item.codigo.trim().toUpperCase())
          .filter(Boolean),
      ),
  );

  readonly columns = computed<DataTableColumn<ProfileItem>[]>(() => [
    {
      id: 'nombre',
      header: 'Perfil',
      sortable: true,
      cell: (row) => row.nombre || EMPTY_CELL_PLACEHOLDER,
      cellTemplate: this.profileCellTemplate(),
    },
    {
      id: 'codigo',
      header: 'Código',
      sortable: true,
      cell: (row) => row.codigo?.trim() || EMPTY_CELL_PLACEHOLDER,
      cellTemplate: this.codeCellTemplate(),
      headerClassName: 'w-56',
    },
    {
      id: 'esProceso',
      header: 'Tipo y procesos',
      cell: (row) =>
        isProcessProfile(row) ? PROCESS_TYPE_LABEL : USER_TYPE_LABEL,
      cellTemplate: this.typeCellTemplate(),
      headerClassName: 'w-64',
    },
  ]);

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

  isProcess(row: ProfileItem): boolean {
    return isProcessProfile(row);
  }

  processCodes(row: ProfileItem): string[] {
    return parseProfileProcessCodes(row.proceso);
  }

  distinctDescription(row: ProfileItem): string | null {
    const desc = row.descripcion?.trim() ?? '';
    const name = row.nombre?.trim() ?? '';
    if (!desc || desc.toLocaleLowerCase() === name.toLocaleLowerCase()) {
      return null;
    }
    return desc;
  }

  isCatalogCode(codigo: string | null | undefined): boolean {
    const catalog = this.catalogCodeSet();
    if (catalog.size === 0) {
      return true;
    }
    const normalized = codigo?.trim().toUpperCase();
    return Boolean(normalized) && catalog.has(normalized!);
  }

  onToolbarAction(event: DataTableToolbarActionEvent<ProfileItem>): void {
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
          .filter((id) => Number.isFinite(id) && id > 0),
      );
    }
  }

  onRowAction(event: DataTableActionEvent<ProfileItem>): void {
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

  onSelectedIdsChange(keys: Array<string | number>): void {
    this.selectedProfileIds.set(keys.map((key) => String(key)));
  }
}
