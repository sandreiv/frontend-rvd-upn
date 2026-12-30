import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';
import { Button } from '../../../../../shared/ui/button/button';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Modal } from '../../../../../shared/ui/modal/modal';
import {
  VarianteBotonTransicionEstado,
  ordenarEstadosRechazoPrimero,
  varianteBotonEstado,
} from '../../../../../shared/models/acciones-estado-carga.model';
import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';
import {
  ProfessorLoadItem,
  ProfessorLoadState,
  professorLoadDisplayName,
} from '../../../professor-preload/model/professor-load.model';
import { DeanVerificationService } from '../../data/dean-verification.service';
import { VERIFICATION_API } from '../../../shared/verification-api.token';
import {
  ActivityHourDetail,
  SummaryDetailColumnDef,
  summaryActivitySections,
  summaryDetailValue,
  summaryHours,
  summaryMoney,
  summaryPercent,
} from '../../model/professor-load-summary.model';

@Component({
  selector: 'app-professor-summary-modal',
  imports: [Modal, Icon, CollapsibleSection, Button],
  templateUrl: './professor-summary-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfessorSummaryModal {
  private readonly verificationApi =
    inject(VERIFICATION_API, { optional: true }) ??
    inject(DeanVerificationService);

  readonly isOpen = input(false);
  readonly contractExpanded = signal(false);
  readonly activitiesExpanded = signal(false);
  readonly costCentersExpanded = signal(false);
  readonly professor = input<ProfessorLoadItem | null>(null);
  readonly linkageLabel = input('');
  readonly coordinationLabel = input('');
  readonly convocatoriaLabel = input('');
  readonly periodLabel = input('');
  readonly close = output<void>();
  readonly loadStateChanged = output<void>();

  private readonly appliedState = signal<ProfessorLoadState | null>(null);
  readonly approvingStateId = signal<number | null>(null);
  readonly comment = signal('');

  readonly money = summaryMoney;
  readonly percent = summaryPercent;
  readonly hours = summaryHours;
  readonly sentence = formatSentenceValue;
  readonly detailText = summaryDetailValue;

  readonly summaryResource = rxResource({
    params: () => {
      if (!this.isOpen()) {
        return undefined;
      }

      const idCargaDocente = this.professor()?.idCargaDocente;
      if (idCargaDocente == null) {
        return undefined;
      }

      return { idCargaDocente };
    },
    stream: ({ params }) =>
      this.verificationApi.getProfessorLoadSummary(params.idCargaDocente),
  });

  readonly summary = computed(() => this.summaryResource.value());
  readonly isLoading = computed(() => this.summaryResource.isLoading());
  readonly contract = computed(() => this.summary()?.valorContratacion ?? null);
  readonly activitySections = computed(() =>
    summaryActivitySections(this.summary()?.horasActividades),
  );
  readonly costCenters = computed(() => this.summary()?.centrosCosto ?? []);

  readonly professorDisplayName = computed(() => {
    const professor = this.professor();
    return professor ? professorLoadDisplayName(professor) : 'NN';
  });

  readonly linkageText = computed(() => this.linkageLabel().trim() || '-');

  readonly coordinationText = computed(
    () => this.coordinationLabel().trim() || '-',
  );

  readonly convocatoriaText = computed(
    () => this.convocatoriaLabel().trim() || '-',
  );

  readonly currentStateId = computed(() => {
    const appliedId = this.appliedState()?.id;
    if (appliedId != null) {
      return appliedId;
    }

    const professor = this.professor();
    return professor?.idEstado ?? professor?.estadoCarga?.id ?? null;
  });

  readonly nextStatesResource = rxResource({
    params: () => {
      if (!this.isOpen()) {
        return undefined;
      }

      const idEstado = this.currentStateId();
      if (idEstado == null) {
        return undefined;
      }

      return { idEstado };
    },
    stream: ({ params }) =>
      this.verificationApi.listNextLoadStates(params.idEstado),
    defaultValue: [] as ProfessorLoadState[],
  });

  readonly ordenEstadoActual = computed(
    () => this.appliedState()?.orden ?? this.professor()?.estadoCarga?.orden ?? null,
  );

  readonly nextStates = computed(() => {
    if (this.nextStatesResource.isLoading()) {
      return [] as ProfessorLoadState[];
    }

    return ordenarEstadosRechazoPrimero(
      this.nextStatesResource.value(),
      this.ordenEstadoActual(),
    );
  });

  varianteBotonEstado(estado: ProfessorLoadState): VarianteBotonTransicionEstado {
    return varianteBotonEstado(this.ordenEstadoActual(), estado.orden);
  }

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        return;
      }

      this.contractExpanded.set(false);
      this.activitiesExpanded.set(false);
      this.costCentersExpanded.set(false);
      this.appliedState.set(null);
      this.approvingStateId.set(null);
      this.comment.set('');
    });
  }

  onCommentInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.comment.set(value);
  }

  changeLoadState(destino: ProfessorLoadState): void {
    const idCargaDocente = this.professor()?.idCargaDocente;
    const idEstado = this.currentStateId();
    const idEstadoDestino = destino.id;
    if (
      idCargaDocente == null ||
      idEstado == null ||
      idEstadoDestino == null ||
      this.approvingStateId() != null
    ) {
      return;
    }

    const comentario = this.comment().trim();
    this.approvingStateId.set(idEstadoDestino);
    firstValueFrom(
      this.verificationApi.changeProfessorLoadState({
        idCargaDocente,
        idEstado,
        idEstadoDestino,
        comentario: comentario || null,
      }),
    )
      .then(() => {
        this.appliedState.set(destino);
        this.comment.set('');
        this.summaryResource.reload();
        this.loadStateChanged.emit();
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => this.approvingStateId.set(null));
  }

  trackDetail(detail: ActivityHourDetail, index: number): string {
    return `${index}-${detail.materia ?? ''}-${detail.grupo ?? ''}`;
  }

  cellClass(column: SummaryDetailColumnDef): string {
    const tone =
      column.id === 'materia'
        ? 'font-semibold text-gray-900 dark:text-white/90'
        : 'text-gray-600 dark:text-gray-300';
    const align = column.align === 'center' ? 'text-center' : '';

    return `break-words px-1.5 py-2 ${tone} ${align}`;
  }
}
