import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';

import { Button } from '../../../../../shared/ui/button/button';
import { DataTable } from '../../../../../shared/ui/data-table/data-table';

import {
  DataTableColumn,
  DataTableToolbarActionEvent,
} from '../../../../../shared/ui/data-table/table.types';

import {
  CoordinationItem,
} from '../../../professor-preload/model/coordination.model';

const EMPTY_VALUE_PLACEHOLDER = '—';
const REFRESH_ACTION_ID = 'refresh';

@Component({
  selector: 'app-th-coordination-table',
  imports: [Button, DataTable],
  templateUrl: './coordination-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinationTable {

  readonly coordinations = input<CoordinationItem[]>([]);

  readonly loading = input(false);

  readonly emptyMessage = input(
    'No hay coordinaciones para mostrar.',
  );

  readonly refresh = output<void>();

  readonly start = output<CoordinationItem>();

  readonly selectedKeys = signal<string[]>([]);

  readonly rowIdentity = (row: CoordinationItem): string =>
    String(row.id);

  readonly selectedCoordination = computed(() =>
    this.coordinations().find(
      item => String(item.id) === this.selectedKeys()[0],
    ) ?? null,
  );

  readonly columns: DataTableColumn<CoordinationItem>[] = [
    {
      id: 'unidadRegional',
      header: 'Unidad',
      cell: row => row.unidadRegional || EMPTY_VALUE_PLACEHOLDER,
      formatAsSentence: true,
    },
    {
      id: 'facultad',
      header: 'Facultad',
      cell: row => row.unidadAreaPadre || EMPTY_VALUE_PLACEHOLDER,
      formatAsSentence: true,
    },
    {
      id: 'coordinacion',
      header: 'Coordinación',
      cell: row => row.nombre || row.unidadArea || EMPTY_VALUE_PLACEHOLDER,
      formatAsSentence: true,
    },
    {
      id: 'esAcademica',
      header: 'Es académica',
      cell: row => row.esAcademica || EMPTY_VALUE_PLACEHOLDER,
    },
    {
      id: 'periodoUniversidad',
      header: 'Periodo académico',
      cell: row => row.periodoUniversidad || EMPTY_VALUE_PLACEHOLDER,
    },
    {
      id: 'docentesPendientes',
      header: 'Pendientes TH',
      cell: row => String(
        row.resumenVerificacion?.docentesPendientes ?? 0,
      ),
    },
  ];

  onSelectionChange(keys: Array<string | number>): void {
    this.selectedKeys.set(
      keys.length
        ? [String(keys[keys.length - 1])]
        : [],
    );
  }

  onToolbarAction(
    event: DataTableToolbarActionEvent<CoordinationItem>,
  ): void {
    if (event.actionId === REFRESH_ACTION_ID) {
      this.selectedKeys.set([]);
      this.refresh.emit();
    }
  }

  onStart(): void {
    const coordination = this.selectedCoordination();

    if (!coordination || this.loading()) {
      return;
    }

    this.start.emit(coordination);
  }

}