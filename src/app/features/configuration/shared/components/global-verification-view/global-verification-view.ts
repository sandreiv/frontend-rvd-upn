import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { Button } from '../../../../../shared/ui/button/button';
import {
  Select,
  type Option as SelectOption,
} from '../../../../../shared/components/form/select/select';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { AppIconName } from '../../../../../shared/ui/icon/icons';
import {
  UniversityPeriodItem,
  toUniversityPeriodSelectOption,
} from '../../../preload-call/model/preload-call.model';
import { CoordinationTreeTable } from '../coordination-tree-table/coordination-tree-table';
// import { summarizeGlobalCoordinations } from '../coordination-tree-table/coordination-tree-rollup.model';
import { VerificationDetail } from '../verification-detail/verification-detail';
import { VERIFICATION_API } from '../../verification-api.token';
import {
  CoordinationItem,
  CoordinationPreloadCallApi,
} from '../../../professor-preload/model/coordination.model';
// import { ExecutiveSummaryBar } from './components/executive-summary-bar/executive-summary-bar';

const EMPTY_NO_RESULTS_MESSAGE = 'No hay coordinaciones para mostrar.';
const EMPTY_SELECT_PERIOD_MESSAGE = 'Seleccione un periodo y pulse Filtrar.';
const EMPTY_SELECT_CALL_MESSAGE = 'Seleccione una convocatoria y pulse Filtrar.';

@Component({
  selector: 'app-global-verification-view',
  imports: [
    Button,
    Select,
    SectionFrame,
    CoordinationTreeTable,
    // ExecutiveSummaryBar,
    VerificationDetail,
  ],
  templateUrl: './global-verification-view.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobalVerificationView implements OnInit {
  private readonly verificationApi = inject(VERIFICATION_API);

  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly iconName = input<AppIconName>('academicCap');
  readonly showExecutiveSummary = input(false);
  readonly showPendingFilter = input(false);
  readonly showSelectionBudget = input(false);

  readonly universityPeriods = signal<UniversityPeriodItem[]>([]);
  readonly selectedPeriodId = signal('');
  readonly appliedPeriodId = signal<number | null>(null);
  readonly isLoadingPeriods = signal(false);

  readonly selectedPreloadCallId = signal('');
  readonly appliedFilterPreloadCallId = signal<string | null>(null);
  readonly selectedCoordination = signal<CoordinationItem | null>(null);
  readonly showDetail = signal(false);

  readonly activePreloadCallsResource = rxResource({
    params: () => {
      const idPeriodoUniversidad = this.resolveSelectedPeriodId();
      if (idPeriodoUniversidad == null) {
        return undefined;
      }
      return { idPeriodoUniversidad };
    },
    stream: ({ params }) =>
      this.verificationApi.getActivePreloadCall(params.idPeriodoUniversidad),
    defaultValue: [] as CoordinationPreloadCallApi[],
  });

  readonly coordinationsResource = rxResource({
    params: () => {
      const idPeriodoUniversidad = this.appliedPeriodId();
      const filterId = this.appliedFilterPreloadCallId();
      const idConvocatoria = Number(filterId);

      if (
        idPeriodoUniversidad == null ||
        filterId == null ||
        filterId === '' ||
        Number.isNaN(idConvocatoria)
      ) {
        return undefined;
      }

      return { idPeriodoUniversidad, idConvocatoria };
    },
    stream: ({ params }) =>
      this.verificationApi.getCoordinations(
        params.idPeriodoUniversidad,
        params.idConvocatoria,
      ),
    defaultValue: [] as CoordinationItem[],
  });

  readonly periodOptions = computed<SelectOption[]>(() =>
    this.universityPeriods().map(toUniversityPeriodSelectOption),
  );

  readonly preloadCallOptions = computed<SelectOption[]>(() => {
    const calls = this.activePreloadCallsResource.hasValue()
      ? this.activePreloadCallsResource.value()
      : [];

    return calls.map((item) => ({
      value: String(item.id),
      label: item.nombre,
    }));
  });

  readonly coordinations = computed<CoordinationItem[]>(() =>
    this.coordinationsResource.hasValue()
      ? this.coordinationsResource.value()
      : [],
  );

  // readonly globalSummary = computed(() =>
  //   summarizeGlobalCoordinations(this.coordinations()),
  // );

  readonly isLoadingPreloadCalls = computed(() =>
    this.activePreloadCallsResource.isLoading(),
  );

  readonly isLoadingCoordinations = computed(() =>
    this.coordinationsResource.isLoading(),
  );

  readonly hasAppliedFilter = computed(
    () =>
      this.appliedPeriodId() != null &&
      this.appliedFilterPreloadCallId() !== null,
  );

  readonly tableEmptyMessage = computed(() => {
    if (this.hasAppliedFilter()) {
      return EMPTY_NO_RESULTS_MESSAGE;
    }

    if (!this.selectedPeriodId()) {
      return EMPTY_SELECT_PERIOD_MESSAGE;
    }

    return EMPTY_SELECT_CALL_MESSAGE;
  });

  ngOnInit(): void {
    void this.loadUniversityPeriods();
  }

  onPeriodChange(periodId: string): void {
    this.selectedPeriodId.set(periodId);
    this.selectedPreloadCallId.set('');
  }

  onPreloadCallChange(preloadCallId: string): void {
    this.selectedPreloadCallId.set(preloadCallId);
  }

  onApplyCoordinationFilter(): void {
    const periodId = this.selectedPeriodId();

    if (!periodId) {
      this.appliedPeriodId.set(null);
      this.appliedFilterPreloadCallId.set(null);
      this.closeDetail();
      return;
    }

    const preloadCallId = this.selectedPreloadCallId();
    const nextPeriodId = Number(periodId);
    const idConvocatoria = Number(preloadCallId);

    if (
      !preloadCallId ||
      Number.isNaN(nextPeriodId) ||
      Number.isNaN(idConvocatoria)
    ) {
      return;
    }

    this.appliedPeriodId.set(nextPeriodId);
    this.appliedFilterPreloadCallId.set(preloadCallId);
    this.closeDetail();
  }

  onRefreshCoordinations(): void {
    if (this.appliedPeriodId() == null) {
      return;
    }

    this.coordinationsResource.reload();
  }

  onStartVerification(coordination: CoordinationItem): void {
    this.selectedCoordination.set(coordination);
    this.showDetail.set(true);
  }

  onBackToCoordinationList(): void {
    this.syncListFilterWithSelectedCoordination();
    this.closeDetail();
  }

  private closeDetail(): void {
    this.showDetail.set(false);
    this.selectedCoordination.set(null);
  }

  private syncListFilterWithSelectedCoordination(): void {
    const coordination = this.selectedCoordination();

    if (!coordination?.idConvocatoria) {
      return;
    }

    const filterId = String(coordination.idConvocatoria);

    this.selectedPreloadCallId.set(filterId);
    this.appliedFilterPreloadCallId.set(filterId);
    this.coordinationsResource.reload();
  }

  private resolveSelectedPeriodId(): number | null {
    const periodId = this.selectedPeriodId();

    if (!periodId) {
      return null;
    }

    const parsed = Number(periodId);
    return Number.isNaN(parsed) ? null : parsed;
  }

  private async loadUniversityPeriods(): Promise<void> {
    this.isLoadingPeriods.set(true);

    try {
      const periods = await firstValueFrom(
        this.verificationApi.getUniversityPeriod(),
      );
      this.universityPeriods.set(periods ?? []);
    } catch (error) {
      console.error('Error al cargar periodos universitarios:', error);
      this.universityPeriods.set([]);
    } finally {
      this.isLoadingPeriods.set(false);
    }
  }
}
