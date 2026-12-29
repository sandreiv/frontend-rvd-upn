import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';

import { rxResource } from '@angular/core/rxjs-interop';

import { Button } from '../../../../../shared/ui/button/button';
import { Badge } from '../../../../../shared/ui/badge/badge';
import { Select } from '../../../../../shared/components/form/select/select';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { TabBar } from '../../../../../shared/ui/tab-bar/tab-bar';
import { Dropdown } from '../../../../../shared/ui/dropdown/dropdown/dropdown';
import { Item } from '../../../../../shared/ui/dropdown/item/item';
import { Icon } from '../../../../../shared/ui/icon/icon';

import {
  TabBarId,
  TabBarItem,
} from '../../../../../shared/ui/tab-bar/tab-bar.types';

import {
  toUniversityPeriodSelectOption,
} from '../../../preload-call/model/preload-call.model';

import {
  linkageTypeLabel,
} from '../../../professor-preload/model/linkage-type.model';

import {
  ProfessorLoadItem,
  professorLoadDisplayName,
} from '../../../professor-preload/model/professor-load.model';

import {
  CoordinationTable,
} from '../../components/coordination-table/coordination-table';

import {
  CoordinationItem,
} from '../../../professor-preload/model/coordination.model';

import {
  HumanResourcesVerificationService,
} from '../../data/human-resources-verification.service';

import {
  SupportDocumentsReview,
} from '../../components/support-documents-review/support-documents-review';

@Component({
  selector: 'app-human-resources-verification',
  imports: [
    Button,
    Badge,
    Select,
    SectionFrame,
    TabBar,
    SupportDocumentsReview,
    CoordinationTable,
    Dropdown,
    Item,
    Icon,
  ],
  templateUrl: './human-resources-verification.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HumanResourcesVerification {

  private readonly service = inject(
    HumanResourcesVerificationService,
  );

  readonly selectedPeriodId = signal('');

  readonly selectedCallId = signal('');

  readonly appliedCallId = signal<number | undefined>(
    undefined,
  );

  readonly requestedLinkageId = signal<TabBarId | null>(
    null,
  );

  readonly search = signal('');

  readonly selectedProfessor =
  signal<ProfessorLoadItem | null>(null);

  readonly selectedCoordination =
  signal<CoordinationItem | null>(null);

  readonly coordinationsResource = rxResource({

    params: () => {
        const idConvocatoria = this.appliedCallId();
        const idPeriodoUniversidad = Number(
        this.selectedPeriodId(),
        );

        if (!idConvocatoria || !idPeriodoUniversidad) {
        return undefined;
        }

        return {
        idConvocatoria,
        idPeriodoUniversidad,
        };
    },

    stream: ({ params }) =>
        this.service.getCoordinations(
        params.idPeriodoUniversidad,
        params.idConvocatoria,
        ),

    });

    readonly coordinations = computed(() =>
    this.coordinationsResource.hasValue()
        ? this.coordinationsResource.value()
        : [],
    );

  readonly periodsResource = rxResource({

    stream: () =>
      this.service.getUniversityPeriods(),

  });

  readonly callsResource = rxResource({

    params: () =>
      this.selectedPeriodId()
        ? Number(this.selectedPeriodId())
        : undefined,

    stream: ({ params }) =>
      this.service.getActiveCalls(params),

  });

  readonly professorsResource = rxResource({

    params: () => {
        const idConvocatoria = this.appliedCallId();
        const coordination = this.selectedCoordination();

        if (!idConvocatoria || !coordination) {
        return undefined;
        }

        return {
        idConvocatoria,
        idCoordinacion: coordination.id,
        };
    },

    stream: ({ params }) =>
        this.service.getLinkageTypesWithProfessors(
        params.idConvocatoria,
        params.idCoordinacion,
        ),

  });


  readonly periodOptions = computed(() =>

    (
      this.periodsResource.hasValue()
        ? this.periodsResource.value()
        : []
    ).map(toUniversityPeriodSelectOption),

  );

  readonly callOptions = computed(() =>

    (
      this.callsResource.hasValue()
        ? this.callsResource.value()
        : []
    ).map(item => ({
      value: String(item.id),
      label: item.nombre,
    })),

  );


  readonly linkageTypes = computed(() =>

    this.professorsResource.hasValue()
      ? this.professorsResource.value()
      : [],

  );

  readonly linkageTabs = computed<TabBarItem[]>(() =>

    this.linkageTypes().map(item => ({
      id: item.idTipoVinculacionConvocatoria,
      label: linkageTypeLabel(item),
      badge: String(item.docentes.length),
    })),

  );

  readonly selectedLinkageId = computed(() => {

    const tabs = this.linkageTabs();

    const requested = this.requestedLinkageId();

    return tabs.some(tab => tab.id === requested)
      ? requested
      : (tabs[0]?.id ?? null);

  });


  readonly professorDisplayName = professorLoadDisplayName;

  readonly visibleProfessors = computed(() => {

    const selected = this.linkageTypes().find(
      item =>
        item.idTipoVinculacionConvocatoria ===
        this.selectedLinkageId(),
    );

    const term = this.search()
      .trim()
      .toLocaleLowerCase();

    return (selected?.docentes ?? []).filter(professor =>

      [
        this.professorDisplayName(professor),
        professor.idCargaDocente,
        professor.estadoCarga?.nombre,
      ].some(value =>
        String(value ?? '')
          .toLocaleLowerCase()
          .includes(term),
      ),

    );

  });

  readonly openProfessorMenuId = signal<number | null>(null);

    toggleProfessorMenu(idCargaDocente: number | null): void {

    if (idCargaDocente == null) {
        return;
    }

    this.openProfessorMenuId.update(current =>
        current === idCargaDocente
        ? null
        : idCargaDocente,
    );
    }

    closeProfessorMenu(): void {
    this.openProfessorMenuId.set(null);
    }

    onLinkageChange(id: TabBarId | null): void {
    this.closeProfessorMenu();
    this.search.set('');
    this.requestedLinkageId.set(id);
    }


  onPeriodChange(value: string): void {

    this.selectedPeriodId.set(value);

    this.selectedCallId.set('');

    this.clearResults();

  }

  onCallChange(value: string): void {

    this.selectedCallId.set(value);

    this.clearResults();

  }

  onFilter(): void {

    if (!this.callOptions().some(
        option => option.value === this.selectedCallId(),
    )) {
        return;
    }

    const id = Number(this.selectedCallId());

    this.selectedCoordination.set(null);
    this.selectedProfessor.set(null);
    this.requestedLinkageId.set(null);
    this.search.set('');

    if (this.appliedCallId() === id) {
        this.coordinationsResource.reload();
    } else {
        this.appliedCallId.set(id);
    }

  }

  onRefreshCoordinations(): void {
    if (this.appliedCallId() !== undefined) {
        this.coordinationsResource.reload();
    }
  }

  onStartCoordination(
    coordination: CoordinationItem,
    ): void {
    this.requestedLinkageId.set(null);
    this.search.set('');
    this.selectedCoordination.set(coordination);
  }

  onBackToCoordinationList(): void {

    this.closeProfessorMenu();

    this.selectedProfessor.set(null);
    this.selectedCoordination.set(null);
    this.requestedLinkageId.set(null);
    this.search.set('');
  }


  openSupportDocuments(
    professor: ProfessorLoadItem,
    ): void {

    this.closeProfessorMenu();

    if (professor.idCargaDocente == null) {
        return;
    }

    this.selectedProfessor.set(professor);
  }

  closeSupportDocuments(): void {

    this.selectedProfessor.set(null);

  }

  onDocumentsReviewed(): void {

    this.selectedProfessor.set(null);
    this.professorsResource.reload();
    this.coordinationsResource.reload();

  }

  private clearResults(): void {
    this.appliedCallId.set(undefined);
    this.selectedCoordination.set(null);
    this.selectedProfessor.set(null);
    this.requestedLinkageId.set(null);
    this.search.set('');
  }

}