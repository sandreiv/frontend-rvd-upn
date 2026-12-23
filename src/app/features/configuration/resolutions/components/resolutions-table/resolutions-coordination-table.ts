
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  EventEmitter,
  input,
  model,
  Output,
} from '@angular/core';

import { Button } from '../../../../../shared/ui/button/button';
import { DataTable } from '../../../../../shared/ui/data-table/data-table';

import {
  DataTableActionEvent,
  DataTableColumn,
  DataTableRowAction,
  DataTableSearchEvent,
  DataTableToolbarActionEvent,
} from '../../../../../shared/ui/data-table/table.types';

import { CoordinationItem } from '../../../professor-preload/model/coordination.model';

@Component({
  selector: 'app-resolutions-coordination-table',
  imports: [Button, DataTable],
  templateUrl: './resolutions-coordination-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResolutionsCoordinationTable {
  coordinations = input<CoordinationItem[]>([]);
  emptyMessage = input('No hay facultades para mostrar.');

  selectedCoordinationIds = model<string[]>([]);

  isStartingResolution = input(false);

  actionLabel = input('Ingresar');
  loadingActionLabel = input('Abriendo...');

  enableSelection = input(true);
  showActionButton = input(true);

  @Output() refreshCoordination = new EventEmitter<void>();
  @Output() startResolution = new EventEmitter<CoordinationItem>();

  readonly rowIdentity = (row: CoordinationItem): string =>
    String(row.id);

  readonly columns: DataTableColumn<CoordinationItem>[] = [
    {
      id: 'unidadRegional',
      header: 'Unidad',
      cell: (row) => row.unidadRegional || '-',
      formatAsSentence: true,
    },
    {
      id: 'unidadArea',
      header: 'Facultad',
      cell: (row) => row.unidadArea || '-',
      formatAsSentence: true,
    },
    {
      id: 'esAcademica',
      header: 'Es académica',
      cell: (row) => row.esAcademica || '-',
    },
    {
      id: 'periodoUniversidad',
      header: 'Periodo',
      cell: (row) => row.periodoUniversidad || '-',
    },
  ];

  readonly rowActions = computed(
    (): DataTableRowAction<CoordinationItem>[] => [],
  );

  onTableAction(
    _event: DataTableActionEvent<CoordinationItem>,
  ): void {}

  onToolbarAction(
    event: DataTableToolbarActionEvent<CoordinationItem>,
  ): void {
    if (event.actionId === 'refresh') {
      this.refreshCoordination.emit();
    }
  }

  onSearchRecords(
    _event: DataTableSearchEvent<CoordinationItem>,
  ): void {}

  onSelectedCoordinationIdsChange(
    keys: Array<string | number>,
  ): void {
    const nextKeys = keys.length
      ? [String(keys[keys.length - 1])]
      : [];

    this.selectedCoordinationIds.set(nextKeys);
  }

  onStartResolution(): void {
    const selectedId = this.selectedCoordinationIds()[0];

    if (!selectedId) {
      return;
    }

    const coordination = this.coordinations().find(
      (item) => String(item.id) === selectedId,
    );

    if (coordination) {
      this.startResolution.emit(coordination);
    }
  }
}
