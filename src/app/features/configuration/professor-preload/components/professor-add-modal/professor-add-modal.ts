import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  EMPTY,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { ToastService } from '../../../../../core/service/toastService';
import { Label } from '../../../../../shared/components/form/label/label';
import {
  TypeaheadOption,
  TypeaheadSelect,
} from '../../../../../shared/components/form/typeahead-select/typeahead-select';
import { DateRangePicker } from '../../../../../shared/components/form/date-range-picker/date-range-picker';
import { InputField } from '../../../../../shared/components/form/input/input-field';
import { Button } from '../../../../../shared/ui/button/button';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Modal } from '../../../../../shared/ui/modal/modal';
import { forNext } from '../../../../../core/utils/for-next.function';
import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';
import { SearchGeneralPersonParams } from '../../../preload-call/model/preload-call.model';
import { CoordinationService } from '../../data/coordination.service';
import { ProfessorSearchResult } from '../../model/coordination.model';
import {
  LinkageTypeItem,
  linkageHoursLimit,
  linkageHoursPeriod,
} from '../../model/linkage-type.model';
import {
  ProfessorLoadDetailItem,
  sumAssignedHours,
} from '../../model/professor-load-detail.model';
import {
  ExistingConvocatoriaAssignment,
  ProfessorLoadItem,
} from '../../model/professor-load.model';
import {
  ContractValue,
  AddProfessorFormSnapshot,
  assignmentFieldsForPayment,
  buildAddProfessorPayload,
  buildContractValueQuery,
  countWeeks,
  formatContractHours,
  formatCurrencyCOP,
  isLockedAssignmentField,
  isPlantLinkage as plantLinkage,
  professorFormFieldKeys,
  resolveProfessorCategory,
} from '../../model/professor-form.config';

@Component({
  selector: 'app-professor-add-modal',
  imports: [
    Modal,
    Label,
    TypeaheadSelect,
    DateRangePicker,
    Button,
    Icon,
    InputField,
    ReactiveFormsModule,
  ],
  templateUrl: './professor-add-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfessorAddModal {
  private readonly coordinationService = inject(CoordinationService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchTerm$ = new Subject<string>();
  private readonly contractInputs$ = new Subject<void>();
  private readonly cdr = inject(ChangeDetectorRef);

  readonly isOpen = input(false);
  readonly anio = input<number | null>(null);
  readonly idCoordinacion = input<number | null>(null);
  readonly linkageType = input<LinkageTypeItem | null>(null);
  readonly existingConvocatoriaAssignments = input<
    Record<number, ExistingConvocatoriaAssignment>
  >({});
  readonly readOnly = input(false);
  readonly detail = input<ProfessorLoadItem | null>(null);
  readonly isShared = input(false);
  readonly close = output<void>();
  readonly selectSharedProfessor = output<ProfessorLoadItem>();

  readonly isProfessorActive = signal(true);
  readonly searchResults = signal<any[]>([]);
  readonly isSearching = signal(false);
  readonly selectedProfessor = signal<ProfessorSearchResult | null>(null);
  readonly selectedSharedProfessor = signal<ProfessorLoadItem | null>(null);
  readonly candidateSharedProfessors = signal<ProfessorLoadItem[]>([]);
  readonly isSaving = signal(false);

  readonly sharedDetailsResource = rxResource({
    params: () => {
      if (!this.isOpen() || !this.isShared()) {
        return undefined;
      }

      const idCargaDocente = this.selectedSharedProfessor()?.idCargaDocente;
      if (idCargaDocente == null) {
        return undefined;
      }

      return { idCargaDocente };
    },
    stream: ({ params }) =>
      this.coordinationService
        .listDetailProfessorLoad(params.idCargaDocente)
        .pipe(catchError(() => of([] as ProfessorLoadDetailItem[]))),
    defaultValue: [] as ProfessorLoadDetailItem[],
  });

  readonly isLoadingSharedDetails = computed(() =>
    this.sharedDetailsResource.isLoading(),
  );

  readonly sharedMaxHours = computed(() =>
    linkageHoursLimit(this.linkageType()),
  );

  readonly sharedMinHours = computed(() => {
    const raw = this.linkageType()?.minimo?.trim() ?? '';
    if (!raw) {
      return null;
    }

    const value = Number(raw.replace(',', '.'));
    return Number.isFinite(value) && value > 0 ? value : null;
  });

  readonly sharedHoursPeriod = computed(() =>
    linkageHoursPeriod(this.linkageType()),
  );

  readonly sharedLinkageLimitLabel = computed(() => {
    const min = this.sharedMinHours();
    const max = this.sharedMaxHours();
    const period = this.sharedHoursPeriod();
    const suffix = period ? ` ${period}` : '';

    if (min != null && max != null && min < max) {
      return `${min} - ${max} h${suffix}`;
    }

    if (max != null) {
      return `Máx. ${max} h${suffix}`;
    }

    return '';
  });

  readonly sharedAssignedHours = computed(() =>
    sumAssignedHours(this.sharedDetailsResource.value()),
  );

  readonly sharedAvailableHours = computed(() => {
    const max = this.sharedMaxHours();
    if (max == null) {
      return null;
    }

    return Math.max(Math.round((max - this.sharedAssignedHours()) * 100) / 100, 0);
  });

  readonly sharedOccupancyPercent = computed(() => {
    const max = this.sharedMaxHours();
    if (max == null || max <= 0) {
      return 0;
    }

    return Math.min(Math.round((this.sharedAssignedHours() / max) * 100), 100);
  });

  readonly sharedProfessorInitials = computed(() => {
    const name = this.selectedSharedProfessor()?.nombreCompleto?.trim() ?? '';
    if (!name) {
      return 'D';
    }
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  });

  readonly sharedCoordinationBreakdown = computed(() => {
    const groups = new Map<string, { nombre: string; hours: number }>();

    forNext(this.sharedDetailsResource.value(), (detail) => {
      const key =
        detail.idCoordinacion != null ? String(detail.idCoordinacion) : 'other';
      const nombre =
        formatSentenceValue(detail.nombreCoordinacion) || 'Otra coordinación';

      let detailHours = 0;
      forNext(detail.detalles, (item) => {
        const raw = item.horas?.trim();
        if (!raw) {
          return;
        }
        const parsed = Number(raw.replace(',', '.'));
        if (Number.isFinite(parsed) && parsed > 0) {
          detailHours = Math.round((detailHours + parsed) * 100) / 100;
        }
      });

      if (detailHours <= 0) {
        return;
      }

      const existing = groups.get(key);
      if (existing) {
        existing.hours = Math.round((existing.hours + detailHours) * 100) / 100;
        return;
      }

      groups.set(key, { nombre, hours: detailHours });
    });

    return [...groups.entries()]
      .map(([key, item]) => ({
        key,
        nombre: item.nombre,
        hours: item.hours,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es-CO'));
  });
  readonly isPlantLinkage = computed(() =>
    plantLinkage(this.linkageType()?.esPlanta),
  );
  readonly isHalfTimeLinkage = computed(
    () => this.linkageType()?.esMedioTiempo === 1,
  );
  readonly activeCategorySnapshot = computed(() => {
    if (this.readOnly()) {
      const loaded = this.detail();
      if (!loaded) {
        return null;
      }

      return resolveProfessorCategory(
        loaded.idCategoriaCatedratico,
        loaded.idCategoriaEscalafon,
        loaded.categoriaCatedratico,
        loaded.categoriaEscalafon,
      );
    }

    const prof = this.selectedProfessor();
    if (!prof) {
      return null;
    }

    const idCatedratico = prof.categoriaCatedratico?.id ?? prof.escalafon?.idCategoriaCatedratico;
    const idEscalafon = prof.categoriaEscalafon?.id ?? prof.escalafon?.idCategoriaEscalafon;
    return resolveProfessorCategory(
      idCatedratico,
      idEscalafon,
      prof.categoriaCatedratico?.descripcion,
      prof.categoriaEscalafon?.descripcion,
    );
  });

  readonly fields = computed(() => {
    return assignmentFieldsForPayment(
      this.linkageType()?.formaPago,
      this.linkageType()?.esPlanta,
    );
  });

  readonly selectedProfessorConflict = computed<string | null>(() => {
    if (this.isShared() || this.readOnly()) {
      return null;
    }

    const professor = this.selectedProfessor();
    if (professor == null) {
      return null;
    }

    const existing = this.existingConvocatoriaAssignments()[professor.id];
    if (!existing) {
      return null;
    }

    const currentTivc = this.linkageType()?.idTipoVinculacionConvocatoria ?? null;
    const currentCoord = this.idCoordinacion();
    const sameLinkage =
      existing.idTipoVinculacionConvocatoria != null &&
      currentTivc != null &&
      existing.idTipoVinculacionConvocatoria === currentTivc;
    const sameCoordination =
      existing.idCoordinacion != null &&
      currentCoord != null &&
      existing.idCoordinacion === currentCoord;

    if (sameLinkage && sameCoordination) {
      return 'Este docente ya se encuentra registrado en esta vinculación y coordinación.';
    }

    const coordLabel = existing.coordinationName || 'otra coordinación';
    if (sameLinkage) {
      return `Este docente ya está registrado en esta vinculación en ${coordLabel}. Para asignarle horas, utilice la opción Vincular docente compartido.`;
    }

    const coordSuffix = existing.coordinationName
      ? ` (${existing.coordinationName})`
      : '';
    return `Este docente ya tiene una carga activa en esta convocatoria en ${existing.linkageLabel}${coordSuffix}. No se permite registrarlo en múltiples vinculaciones simultáneamente.`;
  });

  readonly professorOptionAdapter = (item: unknown): TypeaheadOption => {
    if (this.isShared()) {
      const prof = item as ProfessorLoadItem;
      const doc = prof.documentoIdentidad ? `${prof.documentoIdentidad} - ` : '';
      return {
        value: String(prof.idPersonaGeneral ?? prof.idCargaDocente),
        label: `${doc}${prof.nombreCompleto ?? ''}`,
        data: prof,
      };
    }
    const person = item as ProfessorSearchResult;
    const existing = this.existingConvocatoriaAssignments()[person.id];
    const secondaryLabel = existing
      ? existing.coordinationName
        ? `${existing.linkageLabel} · ${existing.coordinationName}`
        : existing.linkageLabel
      : undefined;
    return {
      value: String(person.id),
      label: person.documentoIdentidad
        ? `${person.documentoIdentidad} - ${person.nombreCompleto}`
        : person.nombreCompleto,
      secondaryLabel,
      badge: existing ? 'Ya vinculado' : undefined,
      data: person,
    };
  };

  readonly professorForm: FormGroup = new FormGroup({
    ...Object.fromEntries(
      professorFormFieldKeys().map((key) => [
        key,
        new FormControl({
          value: '',
          disabled: isLockedAssignmentField(key),
        }),
      ]),
    ),
    fechaInicio: new FormControl(''),
    fechaFin: new FormControl(''),
  });

  constructor() {
    effect(() => {
      if (!this.isOpen() || this.readOnly() || this.isShared()) {
        return;
      }

      this.linkageType();
      this.selectedProfessor();
      this.isOpen();
      this.contractInputs$.next();
    });

    effect(() => {
      if (!this.isOpen()) {
        return;
      }

      if (this.readOnly()) {
        this.applyDetail(this.detail());
        return;
      }

      if (this.isShared()) {
        this.setFormReadOnly(true);
        this.isProfessorActive.set(true);
        this.professorForm.reset();
        this.clearSearch();
        this.loadSharedCandidates();
        return;
      }

      this.setFormReadOnly(false);
      this.isProfessorActive.set(true);
      this.professorForm.reset();
      this.clearSearch();
    });

    effect((onCleanup) => {
      if (!this.isOpen() || this.readOnly() || this.isShared()) {
        return;
      }

      const linkageType = this.linkageType();
      const idTipoVinculacion = linkageType?.id;
      if (idTipoVinculacion == null || plantLinkage(linkageType?.esPlanta)) {
        return;
      }

      const subscription = this.coordinationService
        .getContractHours(idTipoVinculacion)
        .pipe(catchError(() => of(null)))
        .subscribe((hours) => {
          this.professorForm.patchValue({
            horasSemanales: formatContractHours(hours?.minimo, hours?.maximo),
          });
        });

      onCleanup(() => subscription.unsubscribe());
    });

    this.searchTerm$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        tap((term) => {
          this.isSearching.set(this.canSearchProfessor(term));
        }),
        switchMap((term) => this.searchProfessors(term)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((results) => {
        this.searchResults.set(results);
        this.isSearching.set(false);
      });

    this.professorForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.readOnly() || this.isShared()) {
          return;
        }

        this.syncCalculatedWeeks();
        this.contractInputs$.next();
      });

    this.contractInputs$
      .pipe(
        debounceTime(300),
        switchMap(() => this.loadContractValue()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((value) => this.applyContractValue(value));
  }

  onSearchProfessor(query: string): void {
    if (this.selectedProfessor()) {
      this.selectedProfessor.set(null);
      this.applyLockedProfessorFields(null);
    }
    if (this.selectedSharedProfessor()) {
      this.selectedSharedProfessor.set(null);
      this.professorForm.reset({}, { emitEvent: false });
    }

    this.searchTerm$.next(query.trim());
  }

  onConfirmShared(): void {
    const prof = this.selectedSharedProfessor();
    if (!prof) {
      this.toastService.show(
        'Seleccione un docente para vincular.',
        'error',
        'Docente',
      );
      return;
    }
    this.selectSharedProfessor.emit(prof);
    this.close.emit();
  }

  onSave(): void {
    if (this.readOnly() || this.isSaving()) {
      return;
    }

    const professor = this.selectedProfessor();
    if (professor == null) {
      this.toastService.show('Seleccione un docente.', 'error', 'Docente');
      return;
    }

    const conflictMessage = this.selectedProfessorConflict();
    if (conflictMessage) {
      this.toastService.show(conflictMessage, 'error', 'Vinculación duplicada');
      return;
    }

    const categoria = this.activeCategorySnapshot();
    const allowMissingCategory =
      this.isPlantLinkage() &&
      (categoria == null || (!categoria.valid && categoria.reason === 'NONE'));
    if (!categoria?.valid && !allowMissingCategory) {
      const message =
        categoria != null && !categoria.valid && categoria.reason === 'BOTH'
          ? 'El docente tiene dos tipos de categorías.'
          : 'El docente no tiene categoría registrada.';

      this.toastService.show(
        message,
        'error',
        'Categoría',
      );
      return;
    }

    const idCategoriaCatedratico = categoria?.valid && categoria.type === 'CATEDRATICO' ? categoria.id : null;
    const idCategoriaEscalafon = categoria?.valid && categoria.type === 'ESCALAFON' ? categoria.id : null;

    const idTipoVinculacionConvocatoria = this.linkageType()?.idTipoVinculacionConvocatoria ?? null;
    const idCoordinacion = this.idCoordinacion();

    if (idTipoVinculacionConvocatoria == null || idCoordinacion == null) {
      this.toastService.show(
        'No se pudo identificar la vinculación o la coordinación.',
        'error',
        'Carga docente',
      );
      return;
    }

    if (!this.isPlantLinkage()) {
      this.syncCalculatedWeeks();
    }

    const raw = this.professorForm.getRawValue() as Record<string, unknown>;
    const payload = buildAddProfessorPayload(
      this.readProfessorSnapshot(
        raw,
        professor.id,
        idTipoVinculacionConvocatoria,
        idCategoriaCatedratico,
        idCategoriaEscalafon,
        idCoordinacion,
      ),
    );

    this.isSaving.set(true);
    this.coordinationService
      .addProfessor(payload)
      .pipe(
        finalize(() => this.isSaving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.close.emit(),
        error: () => undefined,
      });
  }

  onProfessorSelected(option: TypeaheadOption): void {
    if (this.isShared()) {
      const professor = (option.data as ProfessorLoadItem | undefined) ?? null;
      this.selectedSharedProfessor.set(professor);
      this.applyDetail(professor);
      return;
    }

    const professor = (option.data as ProfessorSearchResult | undefined) ?? null;
    this.selectedProfessor.set(professor);
    this.applyLockedProfessorFields(professor);
  }

  private searchProfessors(term: string) {
    if (this.isShared()) {
      const query = term.trim().toLowerCase();
      const candidates = this.candidateSharedProfessors();
      if (!query) {
        return of(candidates);
      }
      const filtered = candidates.filter((p) => {
        const doc = (p.documentoIdentidad ?? '').toLowerCase();
        const name = (p.nombreCompleto ?? '').toLowerCase();
        return doc.includes(query) || name.includes(query);
      });
      return of(filtered);
    }

    const params = this.buildSearchParams(term);
    const anio = this.anio();
    if (!params || anio == null) {
      return of([] as ProfessorSearchResult[]);
    }

    const search = this.isPlantLinkage()
      ? this.coordinationService.searchCareerProfessor(params, anio)
      : this.coordinationService.searchProfesor(params, anio);

    return search.pipe(catchError(() => of([] as ProfessorSearchResult[])));
  }

  private canSearchProfessor(term: string): boolean {
    if (this.isShared()) {
      return true;
    }
    return this.buildSearchParams(term) != null && this.anio() != null;
  }

  private buildSearchParams(term: string): SearchGeneralPersonParams | null {
    const value = term.trim();
    if (value.length < 2) {
      return null;
    }

    if (/^\d+$/.test(value)) {
      return { documento: value };
    }

    return { nombre: value };
  }

  private applyLockedProfessorFields(
    professor: ProfessorSearchResult | null,
  ): void {
    const category = professor
      ? resolveProfessorCategory(
          professor.categoriaCatedratico?.id ?? professor.escalafon?.idCategoriaCatedratico,
          professor.categoriaEscalafon?.id ?? professor.escalafon?.idCategoriaEscalafon,
          professor.categoriaCatedratico?.descripcion,
          professor.categoriaEscalafon?.descripcion,
        )
      : null;

    const rawSalary = professor?.asignacionSalarial ?? null;
    const salaryAssignment =
      rawSalary != null && this.isHalfTimeLinkage()
        ? Math.round((rawSalary / 2) * 100) / 100
        : rawSalary;

    this.professorForm.patchValue({
      categoria: category?.valid ? category.value : '',

      numeroPuntos:
        professor?.escalafon?.puntos?.trim() ?? '',

      valorPunto: formatCurrencyCOP(
        professor?.valorPunto ?? null
      ),

      asignacionSalarial: formatCurrencyCOP(
        salaryAssignment
      ),
    });

    this.cdr.markForCheck();
  }

  private clearSearch(): void {
    this.searchResults.set([]);
    this.selectedProfessor.set(null);
    this.selectedSharedProfessor.set(null);
    this.candidateSharedProfessors.set([]);
    this.isSearching.set(false);
    this.applyLockedProfessorFields(null);
    this.applyContractValue(null);
  }

  private loadSharedCandidates(): void {
    const lt = this.linkageType();
    const coordId = this.idCoordinacion();
    if (!lt?.idTipoVinculacionConvocatoria) {
      return;
    }
    this.isSearching.set(true);
    this.coordinationService
      .listProfessors(lt.idTipoVinculacionConvocatoria)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (professors) => {
          const coordStr = String(coordId);
          const candidates = (professors ?? []).filter((p) => {
            if (p.idCoordinacion === coordId) {
              return false;
            }
            if (p.idsCoordinacionesDetalle) {
              const ids = p.idsCoordinacionesDetalle
                .split(',')
                .map((s) => s.trim());
              if (ids.includes(coordStr)) {
                return false;
              }
            }
            return true;
          });
          this.candidateSharedProfessors.set(candidates);
          this.searchResults.set(candidates);
          this.isSearching.set(false);
        },
        error: () => {
          this.candidateSharedProfessors.set([]);
          this.searchResults.set([]);
          this.isSearching.set(false);
        },
      });
  }

  private applyDetail(detail: ProfessorLoadItem | null): void {
    this.selectedProfessor.set(null);
    this.professorForm.reset({}, { emitEvent: false });
    this.setFormReadOnly(true);

    if (detail == null) {
      return;
    }

    const category = resolveProfessorCategory(
      detail.idCategoriaCatedratico,
      detail.idCategoriaEscalafon,
      detail.categoriaCatedratico,
      detail.categoriaEscalafon,
    );

    this.professorForm.patchValue(
      {
        categoria: category.valid ? category.value : '',
        numeroPuntos: detail.puntos ?? '',
        valorPunto: formatCurrencyCOP(detail.valorPunto),
        asignacionSalarial: formatCurrencyCOP(detail.asignacionSalarial),
        fechaInicio: this.dateOnly(detail.cargaFechaInicio),
        fechaFin: this.dateOnly(detail.cargaFechaFin),
        semanas: detail.semanas ?? '',
        horasSemanales: detail.horas ?? '',
        valorHora: formatCurrencyCOP(detail.valorHora),
        valorContrato: formatCurrencyCOP(detail.valorContrato),
        valorPrestaciones: formatCurrencyCOP(detail.valorPrestaciones),
        totalContrato: formatCurrencyCOP(detail.totalContrato),
      },
      { emitEvent: false },
    );
  }

  private setFormReadOnly(locked: boolean): void {
    const keys = [...professorFormFieldKeys(), 'fechaInicio', 'fechaFin'];

    for (let index = 0; index < keys.length; index += 1) {
      const control = this.professorForm.get(keys[index]);
      if (!control) {
        continue;
      }

      const disabled = locked || isLockedAssignmentField(keys[index]);
      if (disabled) {
        control.disable({ emitEvent: false });
        continue;
      }

      control.enable({ emitEvent: false });
    }
  }

  private dateOnly(value: string | null): string {
    return value?.trim().slice(0, 10) ?? '';
  }

  private loadContractValue() {
    if (this.readOnly() || this.isShared()) {
      return EMPTY;
    }

    const query = this.resolveContractQuery();
    if (!query) {
      this.applyContractValue(null);
      return EMPTY;
    }

    return this.coordinationService.calculateContractValue(query).pipe(
      catchError(() => of(null)),
    );
  }

  private syncCalculatedWeeks(): void {
    const raw = this.professorForm.getRawValue() as Record<string, unknown>;

    const weeks = countWeeks(
      this.readControl(raw, 'fechaInicio'),
      this.readControl(raw, 'fechaFin'),
    );

    this.professorForm.patchValue(
      {
        semanas: weeks == null ? '' : String(weeks),
      },
      { emitEvent: false },
    );

    this.cdr.markForCheck();
  }

  private resolveContractQuery() {
    if (this.isPlantLinkage()) {
      return null;
    }

    this.syncCalculatedWeeks();

    if (!this.isOpen() || this.selectedProfessor() == null) {
      return null;
    }

    const raw = this.professorForm.getRawValue() as Record<string, unknown>;
    const linkageType = this.linkageType();

    return buildContractValueQuery({
      formaPago: linkageType?.formaPago ?? null,
      idTipoVinculacion: linkageType?.id ?? null,
      fechaInicio: this.readControl(raw, 'fechaInicio'),
      fechaFin: this.readControl(raw, 'fechaFin'),
      numeroPuntos: this.readControl(raw, 'numeroPuntos'),
      valorPunto: this.readControl(raw, 'valorPunto'),
      asignacionSalarial: this.readControl(raw, 'asignacionSalarial'),
      semanas: this.readControl(raw, 'semanas'),
      horasSemanales: this.readControl(raw, 'horasSemanales'),
      valorHora: this.readControl(raw, 'valorHora'),
    });
  }

  private readProfessorSnapshot(
    raw: Record<string, unknown>,
    idPersonaGeneral: number,
    idTipoVinculacionConvocatoria: number,
    idCategoriaCatedratico: number | null,
    idCategoriaEscalafon: number | null,
    idCoordinacion: number,
  ): AddProfessorFormSnapshot {
    return {
      plant: this.isPlantLinkage(),
      formaPago: this.linkageType()?.formaPago ?? null,
      idPersonaGeneral,
      idTipoVinculacionConvocatoria,
      idCategoriaCatedratico,
      idCategoriaEscalafon,
      idCoordinacion,
      fechaInicio: this.readControl(raw, 'fechaInicio'),
      fechaFin: this.readControl(raw, 'fechaFin'),
      valorContrato: this.readControl(raw, 'valorContrato'),
      valorPrestaciones: this.readControl(raw, 'valorPrestaciones'),
      asignacionSalarial: this.readControl(raw, 'asignacionSalarial'),
      totalContrato: this.readControl(raw, 'totalContrato'),
      horas: this.readControl(raw, 'horasSemanales'),
      valorHora: this.readControl(raw, 'valorHora'),
      puntos: this.readControl(raw, 'numeroPuntos'),
      valorPunto: this.readControl(raw, 'valorPunto'),
      semanas: this.readControl(raw, 'semanas'),
    };
  }

  private readControl(raw: Record<string, unknown>, key: string): string {
    const value = raw[key];
    return value == null ? '' : String(value);
  }

  private applyContractValue(value: ContractValue | null): void {
    this.professorForm.patchValue(
      {
        valorContrato: formatCurrencyCOP(
          value?.valorContrato ?? null
        ),

        valorPrestaciones: formatCurrencyCOP(
          value?.totalPrestaciones ?? null
        ),

        totalContrato: formatCurrencyCOP(
          value?.totalContrato ?? null
        ),
      },
      { emitEvent: false },
    );

    this.cdr.markForCheck();
  }

  onProfessorActiveChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.isProfessorActive.set(input.checked);
  }
}
