import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from "@angular/core";
import { SectionFrame } from "../../../../../shared/ui/section-frame/section-frame";
import { Select, type Option as SelectOption } from "../../../../../shared/components/form/select/select";
import { Button } from "../../../../../shared/ui/button/button";
import { ResolutionsService } from "../../data/resolutions.service";
import { toUniversityPeriodSelectOption, UniversityPeriodItem } from "../../../preload-call/model/preload-call.model";
import { CoordinationItem, CoordinationPreloadCallApi } from "../../../professor-preload/model/coordination.model";
import { rxResource } from "@angular/core/rxjs-interop";
import { firstValueFrom } from "rxjs";
import { ResolutionsCoordinationTable } from "../../components/resolutions-table/resolutions-coordination-table";
import { ResolutionsDetail } from "../../components/resolutions-detail/resolutions-detail";

@Component({
  selector: 'app-resolutions',
  imports: [SectionFrame, Select, Button, ResolutionsCoordinationTable, ResolutionsDetail],
  templateUrl: './resolutions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Resolutions implements OnInit {
  private readonly resolutionsService = inject(ResolutionsService);

  readonly universityPeriods = signal<UniversityPeriodItem[]>([]);
  readonly selectedPeriodId = signal('');
  readonly appliedPeriodId = signal<number | null>(null);
  readonly isLoadingPeriods = signal(false);

  readonly selectedPreloadCallId = signal('');
  readonly appliedFilterPreloadCallId = signal<string | null>(null);

  readonly selectedCoordinationIds = signal<string[]>([]);
  readonly selectedCoordination = signal<CoordinationItem | null>(null);
  readonly showResolutionDetail = signal(false);

  readonly activePreloadCallsResource = rxResource({
    params: () => {
      const idPeriodoUniversidad = this.resolveSelectedPeriodId();

      if (idPeriodoUniversidad == null) {
        return undefined;
      }

      return { idPeriodoUniversidad };
    },
    stream: ({ params }) =>
      this.resolutionsService.getActivePreloadCall(
        params.idPeriodoUniversidad,
      ),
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
      this.resolutionsService.getFaculties(
        params.idPeriodoUniversidad,
        params.idConvocatoria,
      ),
    defaultValue: [] as CoordinationItem[],
  });

  readonly periodOptions = computed<SelectOption[]>(() =>
    this.universityPeriods().map(toUniversityPeriodSelectOption),
  );

  readonly preloadCallOptions = computed<SelectOption[]>(() =>
    this.activePreloadCallsResource.value().map((item) => ({
      value: String(item.id),
      label: item.nombre,
    })),
  );

  readonly coordinations = computed(() =>
    this.coordinationsResource.value(),
  );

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
      return 'No hay facultades para mostrar.';
    }

    if (!this.selectedPeriodId()) {
      return 'Seleccione un periodo y pulse Filtrar.';
    }

    return 'Seleccione una convocatoria y pulse Filtrar.';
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
      this.selectedCoordinationIds.set([]);
      this.closeResolutionDetail();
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
    this.selectedCoordinationIds.set([]);
    this.closeResolutionDetail();
  }

  onRefreshCoordinations(): void {
    if (this.appliedPeriodId() == null) {
      return;
    }

    this.coordinationsResource.reload();
  }

  onStartResolution(coordination: CoordinationItem): void {
    this.selectedCoordination.set(coordination);
    this.showResolutionDetail.set(true);
  }

  onBackToCoordinationList(): void {
    this.closeResolutionDetail();
  }

  private closeResolutionDetail(): void {
    this.showResolutionDetail.set(false);
    this.selectedCoordination.set(null);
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
        this.resolutionsService.getUniversityPeriod(),
      );

      this.universityPeriods.set(periods ?? []);
    } catch (error) {
      console.error(
        'Error al cargar periodos universitarios:',
        error,
      );

      this.universityPeriods.set([]);
    } finally {
      this.isLoadingPeriods.set(false);
    }
  }
}