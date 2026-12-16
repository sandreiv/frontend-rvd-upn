import { ChangeDetectionStrategy, Component, EventEmitter, Output, input, model } from '@angular/core';
import { DataTable } from '../../../../../../shared/ui/data-table/data-table';
import {
  DataTableActionEvent,
  DataTableColumn,
  DataTableRowAction,
  DataTableToolbarActionEvent,
} from '../../../../../../shared/ui/data-table/table.types';
import { ProgramRestrictionItem } from '../../../model/coordination-administration.model';

@Component({
  selector: 'app-program-restriction-table',
  imports: [DataTable],
  templateUrl: './program-restriction-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgramRestrictionTable {
  restrictions = input<ProgramRestrictionItem[]>([]);
  selectedRestrictionIds = model<string[]>([]);
  emptyMessage = input('No hay restricciones de programas registradas.');
  searchPlaceholder = input('Buscar programa o persona...');
  canAdd = input(true);

  @Output() refreshRestrictions = new EventEmitter<void>();
  @Output() addRestriction = new EventEmitter<void>();
  @Output() editRestriction = new EventEmitter<ProgramRestrictionItem>();
  @Output() deleteRestriction = new EventEmitter<ProgramRestrictionItem>();
  @Output() deleteAll = new EventEmitter<number[]>();

  readonly rowIdentity = (row: ProgramRestrictionItem): string => String(row.id);

  readonly columns: DataTableColumn<ProgramRestrictionItem>[] = [
    {
      id: 'codigoPrograma',
      header: 'Código',
      cell: (row) => row.codigoPrograma || '-',
    },
    {
      id: 'programa',
      header: 'Programa',
      cell: (row) => row.programa || '-',
      formatAsSentence: true,
    },
    {
      id: 'persona',
      header: 'Persona',
      cell: (row) => row.persona || '-',
      formatAsSentence: true,
    },
    {
      id: 'documentoIdentidad',
      header: 'Documento',
      cell: (row) => row.documentoIdentidad || '-',
    },
    {
      id: 'estado',
      header: 'Estado',
      cell: (row) => this.formatStatus(row.estado),
    },
  ];

  readonly rowActions: DataTableRowAction<ProgramRestrictionItem>[] = [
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

  onToolbarAction(event: DataTableToolbarActionEvent<ProgramRestrictionItem>): void {
    if (event.actionId === 'refresh') {
      this.refreshRestrictions.emit();
      return;
    }

    if (event.actionId === 'add') {
      this.addRestriction.emit();
      return;
    }

    if (event.actionId === 'deleteAll') {
      this.deleteAll.emit(
        event.selectedIds
          .map((id) => Number(id))
          .filter((id) => Number.isFinite(id)),
      );
    }
  }

  onRowAction(event: DataTableActionEvent<ProgramRestrictionItem>): void {
    if (event.actionId === 'edit') {
      this.editRestriction.emit(event.row);
      return;
    }

    if (event.actionId === 'delete') {
      this.deleteRestriction.emit(event.row);
    }
  }

  onSelectedIdsChange(keys: Array<string | number>): void {
    this.selectedRestrictionIds.set(keys.map((key) => String(key)));
  }

  private formatStatus(value: string): string {
    const normalized = String(value ?? '').trim().toUpperCase();
    return normalized === '1' || normalized === 'ACTIVO' || normalized === 'A'
      ? 'Activo'
      : 'Inactivo';
  }
}
