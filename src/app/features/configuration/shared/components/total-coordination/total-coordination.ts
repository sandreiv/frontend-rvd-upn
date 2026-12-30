import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { COORDINATION_VIEW_API } from '../../../shared/coordination-view.api';
import { CoordinationItem } from '../../../professor-preload/model/coordination.model';
import {
  EMPTY_COORDINATION_LOAD_TOTAL,
  formatLoadHours,
} from '../../../professor-preload/model/coordination-load-total.model';
import { formatCurrencyValue } from '../../../../../shared/utils/currency.util';

@Component({
  selector: 'app-total-coordination',
  imports: [],
  templateUrl: './total-coordination.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TotalCoordination {
  private readonly coordinationApi = inject(COORDINATION_VIEW_API);

  readonly coordination = input.required<CoordinationItem>();

  readonly loadTotalResource = rxResource({
    params: () => {
      const coordination = this.coordination();
      if (coordination.idConvocatoria == null) {
        return undefined;
      }

      return {
        idCoordinacion: coordination.id,
        idConvocatoria: coordination.idConvocatoria,
      };
    },
    stream: ({ params }) =>
      this.coordinationApi.getCoordinationLoadTotal(
        params.idCoordinacion,
        params.idConvocatoria,
      ),
    defaultValue: EMPTY_COORDINATION_LOAD_TOTAL,
  });

  readonly total = computed(() =>
    this.loadTotalResource.hasValue()
      ? this.loadTotalResource.value()
      : EMPTY_COORDINATION_LOAD_TOTAL,
  );

  readonly isLoading = computed(() => this.loadTotalResource.isLoading());

  readonly parentHours = computed(() => this.total().totalHorasCarga ?? []);

  readonly docentesLabel = computed(() =>
    this.amountLabel(this.total().totalDocentes, false),
  );

  readonly prestacionesLabel = computed(() =>
    this.amountLabel(this.total().totalPrestaciones, true),
  );

  readonly contratosLabel = computed(() =>
    this.amountLabel(this.total().totalContratos, true),
  );

  readonly cargaLabel = computed(() =>
    this.amountLabel(this.total().totalPreasignacion, true),
  );

  readonly totalHorasLabel = computed(() => {
    if (this.isLoading()) {
      return '…';
    }

    return formatLoadHours(this.total().totalHoras);
  });

  hoursLabel(hours: number): string {
    return formatLoadHours(hours);
  }

  private amountLabel(value: number, asCurrency: boolean): string {
    if (this.isLoading()) {
      return '…';
    }

    if (asCurrency) {
      return formatCurrencyValue(value);
    }

    return String(value ?? 0);
  }
}
