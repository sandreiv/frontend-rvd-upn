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
  DataTableToolbarActionEvent,
} from '../../../../../shared/ui/data-table/table.types';
import { RestriccionActividadItem } from '../../model/restricciones-actividades.model';

@Component({
  selector: 'app-restricciones-actividades-table',
  imports: [DataTable],
  templateUrl:
    './restricciones-actividades-table.html',
  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class RestriccionesActividadesTable {
  items = input<RestriccionActividadItem[]>([]);
  selectedIds = model<string[]>([]);

  @Output()
  refreshItems =
    new EventEmitter<void>();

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
