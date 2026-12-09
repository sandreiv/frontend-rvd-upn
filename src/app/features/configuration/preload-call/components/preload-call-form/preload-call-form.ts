import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { Button } from '../../../../../shared/ui/button/button';
import { Checkbox } from '../../../../../shared/components/form/input/checkbox';
import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';
import { DateRangePicker } from '../../../../../shared/components/form/date-range-picker/date-range-picker';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { InputField } from '../../../../../shared/components/form/input/input-field';
import { Label } from '../../../../../shared/components/form/label/label';
import { Option as SelectOption, Select } from '../../../../../shared/components/form/select/select';
import { formatSentenceValue } from '../../../../../shared/utils/normalized-text.util';

import { PreloadCallService } from '../../data/preload-call.service';
import {
  ClasificacionDocenteItem,
  ConvocatoriaFormularioDTO,
  DedicacionDocenteItem,
  PeriodoExtensionDTO,
  TipoHorasItem,
  TipoVinculacionConvocatoriaItem,
  TipoVinculacionDTO,
  UniversityPeriodItem,
  formatUniversityPeriodLabel,
} from '../../model/preload-call.model';

@Component({
  selector: 'app-preload-call-form',
  imports: [
    ReactiveFormsModule,
    InputField,
    Label,
    Checkbox,
    Select,
    Button,
    Icon,
    CollapsibleSection,
    DateRangePicker,
  ],
  templateUrl: './preload-call-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreloadCallForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly preloadCallService = inject(PreloadCallService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly universityPeriods = signal<UniversityPeriodItem[]>([]);
  private readonly tiposVinculacionCatalog = signal<TipoVinculacionDTO[]>([]);

  readonly mode = input<'create' | 'edit' | 'read'>('create');
  readonly preloadCall = input<ConvocatoriaFormularioDTO | null>(null);
  readonly isSaving = input<boolean>(false);

  readonly submitPreloadCall = output<ConvocatoriaFormularioDTO>();
  readonly closeForm = output<void>();

  readonly isReadOnly = computed(() => this.mode() === 'read');
  readonly submitButtonLabel = computed(() => (this.mode() === 'edit' ? 'Actualizar' : 'Guardar'));

  readonly callInfoSectionExpanded = signal(true);
  readonly vinculacionSectionExpanded = signal(true);
  readonly periodoExtensionSectionExpanded = signal(true);
  readonly saveError = signal<string | null>(null);

  readonly vinculaciones = signal<TipoVinculacionConvocatoriaItem[]>([]);
  readonly selectedTipoVinculacionId = signal('');
  readonly vinculacionSelectorKey = signal(0);

  readonly periodosExtension = signal<PeriodoExtensionDTO[]>([]);
  readonly selectedPeriodoExtensionId = signal('');
  readonly periodoExtensionSelectorKey = signal(0);

  readonly clasificacionesDocente = signal<ClasificacionDocenteItem[]>([]);
  readonly dedicacionesDocente = signal<DedicacionDocenteItem[]>([]);
  readonly tiposHoras = signal<TipoHorasItem[]>([]);

  readonly form = this.fb.group({
    id: this.fb.control<number | null>(null),
    nombre: this.fb.nonNullable.control('', [Validators.required]),
    descripcion: this.fb.nonNullable.control(''),
    idPeriodoUniversidad: this.fb.nonNullable.control('', [Validators.required]),
    esIntersemestral: this.fb.nonNullable.control(false),
    fechaInicio: this.fb.nonNullable.control('', [Validators.required]),
    fechaFin: this.fb.nonNullable.control('', [Validators.required]),
    idRelacion: this.fb.control<number | null>(null),
  });

  readonly selectedMainPeriodId = toSignal(
    this.form.controls.idPeriodoUniversidad.valueChanges,
    { initialValue: this.form.controls.idPeriodoUniversidad.value }
  );

  readonly selectedMainPeriod = computed(() => {
    const idStr = this.selectedMainPeriodId();
    if (!idStr) return null;
    const id = Number(idStr);
    return this.universityPeriods().find((p) => p.id === id) ?? null;
  });

  readonly mainPeriodYear = computed(() => {
    const period = this.selectedMainPeriod();
    if (!period) return null;
    return period.anio ?? period.ano ?? null;
  });

  readonly universityPeriodOptions = computed((): SelectOption[] =>
    this.universityPeriods().map((period) => {
      const anio = period.anio ?? period.ano ?? '';
      const codigo = period.codigoPeriodo ? ` (${period.codigoPeriodo})` : '';
      return {
        value: String(period.id),
        label: `${anio} - ${period.periodo}${codigo}`,
        badge: formatSentenceValue(period.tipoPeriodo?.trim()) || undefined,
      };
    }),
  );

  readonly availablePeriodoExtensionOptions = computed((): SelectOption[] => {
    const mainPeriod = this.selectedMainPeriod();
    if (!mainPeriod) return [];
    const year = this.mainPeriodYear();
    if (!year) return [];
    const semester = mainPeriod.periodo;

    const assignedIds = new Set(this.periodosExtension().map((p) => p.idPeriodoUniversidad));
    assignedIds.add(mainPeriod.id);

    return this.universityPeriods()
      .filter((p) => {
        const pYear = p.anio ?? p.ano;
        const pSemester = p.periodo;
        return pYear === year && pSemester === semester && !assignedIds.has(p.id);
      })
      .map((p) => {
        const anio = p.anio ?? p.ano ?? '';
        const codigo = p.codigoPeriodo ? ` (${p.codigoPeriodo})` : '';
        return {
          value: String(p.id),
          label: `${anio} - ${p.periodo}${codigo}`,
          badge: formatSentenceValue(p.tipoPeriodo?.trim()) || undefined,
        };
      });
  });

  getTipoVinculacionNombre(idTipoVinculacion: number): string {
    const tivi = this.tiposVinculacionCatalog().find((t) => t.id === idTipoVinculacion);
    if (!tivi) return `Vinculación #${idTipoVinculacion}`;
    const cldo = this.clasificacionesDocente().find((c) => c.id === tivi.idClasificacionDocente)?.descripcion;
    const dedo = this.dedicacionesDocente().find((d) => d.id === tivi.idDedicacionDocente)?.descripcion;
    let base = `Vinculación #${tivi.id}`;
    if (cldo && dedo) {
      base = `${formatSentenceValue(cldo)} - ${formatSentenceValue(dedo)}`;
    } else if (cldo) {
      base = formatSentenceValue(cldo);
    } else if (dedo) {
      base = formatSentenceValue(dedo);
    } else if (tivi.tipoContrato) {
      base = formatSentenceValue(tivi.tipoContrato);
    }
    if (tivi.esPlanta === 1 && !base.toLocaleLowerCase('es-CO').includes('planta')) {
      return `${base} (Planta)`;
    }
    return base;
  }

  getEsPlanta(idTipoVinculacion: number): boolean {
    const tivi = this.tiposVinculacionCatalog().find((t) => t.id === idTipoVinculacion);
    return tivi?.esPlanta === 1;
  }

  readonly availableTipoVinculacionOptions = computed((): SelectOption[] => {
    const assignedIds = new Set(this.vinculaciones().map((v) => v.idTipoVinculacion));
    return this.tiposVinculacionCatalog()
      .filter((tivi) => !assignedIds.has(tivi.id))
      .map((tivi) => ({
        value: String(tivi.id),
        label: this.getTipoVinculacionNombre(tivi.id),
      }));
  });

  constructor() {
    effect(() => {
      const detail = this.preloadCall();
      if (!detail) {
        return;
      }

      this.form.patchValue({
        id: detail.id ?? null,
        nombre: detail.nombre ?? '',
        descripcion: detail.descripcion ?? '',
        idPeriodoUniversidad: detail.idPeriodoUniversidad ? String(detail.idPeriodoUniversidad) : '',
        esIntersemestral: detail.esIntersemestral === '1',
        fechaInicio: detail.fechaInicio ? this.normalizeDateString(detail.fechaInicio) : '',
        fechaFin: detail.fechaFin ? this.normalizeDateString(detail.fechaFin) : '',
        idRelacion: detail.idRelacion ?? null,
      });

      this.vinculaciones.set(detail.vinculaciones ?? []);
      this.periodosExtension.set(detail.periodosExtension ?? []);
    });

    effect(() => {
      if (this.isReadOnly()) {
        this.form.disable({ emitEvent: false });
      } else {
        this.form.enable({ emitEvent: false });
      }
    });
  }

  ngOnInit(): void {
    forkJoin({
      periods: this.preloadCallService.getUniversityPeriod(),
      vinculaciones: this.preloadCallService.getTiposVinculacion(),
      clasificaciones: this.preloadCallService.getClasificacionesDocente(),
      dedicaciones: this.preloadCallService.getDedicacionesDocente(),
      tiposHoras: this.preloadCallService.getTiposHoras(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ periods, vinculaciones, clasificaciones, dedicaciones, tiposHoras }) => {
          this.universityPeriods.set(periods ?? []);
          this.tiposVinculacionCatalog.set(vinculaciones ?? []);
          this.clasificacionesDocente.set(clasificaciones ?? []);
          this.dedicacionesDocente.set(dedicaciones ?? []);
          this.tiposHoras.set(tiposHoras ?? []);
        },
        error: (err) => {
          console.error('Error cargando catálogos de convocatoria:', err);
        },
      });
  }

  onSelectTipoVinculacion(value: string): void {
    if (!value) return;
    const selectedId = Number(value);
    if (!selectedId) return;

    const catalogItem = this.tiposVinculacionCatalog().find((t) => Number(t.id) === selectedId);
    if (!catalogItem) return;

    const current = this.vinculaciones();
    if (!current.some((v) => Number(v.idTipoVinculacion) === selectedId)) {
      this.vinculaciones.set([
        ...current,
        {
          id: null,
          idTipoVinculacion: selectedId,
          nombreTipoVinculacion: this.getTipoVinculacionNombre(selectedId),
          estado: '1',
        },
      ]);
    }
    this.selectedTipoVinculacionId.set('');
    this.vinculacionSelectorKey.update((k) => k + 1);
  }

  removeVinculacion(idTipoVinculacion: number): void {
    const targetId = Number(idTipoVinculacion);
    this.vinculaciones.update((items) =>
      items.filter((item) => Number(item.idTipoVinculacion) !== targetId),
    );
    this.selectedTipoVinculacionId.set('');
    this.vinculacionSelectorKey.update((k) => k + 1);
  }

  onSelectPeriodoExtension(value: string): void {
    if (!value) return;
    const selectedId = Number(value);
    if (!selectedId) return;

    const periodItem = this.universityPeriods().find((p) => Number(p.id) === selectedId);
    if (!periodItem) return;

    const anio = periodItem.anio ?? periodItem.ano ?? '';
    const codigo = periodItem.codigoPeriodo ? ` (${periodItem.codigoPeriodo})` : '';
    const current = this.periodosExtension();
    if (!current.some((p) => Number(p.idPeriodoUniversidad) === selectedId)) {
      this.periodosExtension.set([
        ...current,
        {
          id: null,
          idPeriodoUniversidad: selectedId,
          nombrePeriodo: `${anio} - ${periodItem.periodo}${codigo}`,
        },
      ]);
    }
    this.selectedPeriodoExtensionId.set('');
    this.periodoExtensionSelectorKey.update((k) => k + 1);
  }

  removePeriodoExtension(idPeriodoUniversidad: number): void {
    const targetId = Number(idPeriodoUniversidad);
    this.periodosExtension.update((items) =>
      items.filter((item) => Number(item.idPeriodoUniversidad) !== targetId),
    );
    this.selectedPeriodoExtensionId.set('');
    this.periodoExtensionSelectorKey.update((k) => k + 1);
  }

  getPeriodoExtensionNombre(idPeriodoUniversidad: number): string {
    const period = this.universityPeriods().find((p) => p.id === idPeriodoUniversidad);
    if (period) {
      return formatUniversityPeriodLabel(period);
    }
    const current = this.periodosExtension().find((p) => p.idPeriodoUniversidad === idPeriodoUniversidad);
    if (current?.nombrePeriodo) return current.nombrePeriodo;
    return `Periodo #${idPeriodoUniversidad}`;
  }

  getHorasRange(idTipoVinculacion: number): string {
    const item = this.tiposVinculacionCatalog().find((t) => t.id === idTipoVinculacion);
    if (!item) return '-';
    const min = this.parsePositiveHours(item.minimo);
    const max = this.parsePositiveHours(item.maximo);
    if (min == null && max == null) {
      return '-';
    }

    const range =
      min != null && max != null && min < max
        ? `${min} - ${max} h`
        : `${max ?? min} h`;
    const tipoDesc = item.tipoHoras
      ? (this.tiposHoras().find((th) => th.valor === item.tipoHoras)?.descripcion ??
          formatSentenceValue(item.tipoHoras))
      : '';
    const tipo = tipoDesc ? ` (${tipoDesc})` : '';
    return `${range}${tipo}`;
  }

  private parsePositiveHours(value: number | string | null | undefined): number | null {
    if (value == null) {
      return null;
    }
    const text = String(value).trim();
    if (!text) {
      return null;
    }
    const numeric = Number(text.replace(',', '.'));
    return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
  }

  getFormaPago(idTipoVinculacion: number): string {
    const item = this.tiposVinculacionCatalog().find((t) => t.id === idTipoVinculacion);
    return item?.formaPago ? formatSentenceValue(item.formaPago) : '-';
  }

  getTipoContrato(idTipoVinculacion: number): string {
    const item = this.tiposVinculacionCatalog().find((t) => t.id === idTipoVinculacion);
    return item?.tipoContrato ? formatSentenceValue(item.tipoContrato) : '-';
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.saveError.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.saveError.set('Por favor complete todos los campos obligatorios.');
      return;
    }

    const raw = this.form.getRawValue();
    const payload: ConvocatoriaFormularioDTO = {
      id: raw.id,
      idPeriodoUniversidad: Number(raw.idPeriodoUniversidad),
      idRelacion: raw.idRelacion,
      nombre: raw.nombre.trim(),
      descripcion: raw.descripcion ? raw.descripcion.trim() : null,
      fechaInicio: raw.fechaInicio,
      fechaFin: raw.fechaFin,
      estado: '1',
      esIntersemestral: raw.esIntersemestral ? '1' : '0',
      vinculaciones: this.vinculaciones().map((v) => ({
        ...v,
        estado: v.estado === '0' || v.estado === 'INACTIVO' ? '0' : '1',
      })),
      periodosExtension: this.periodosExtension(),
    };

    this.submitPreloadCall.emit(payload);
  }

  private normalizeDateString(dateValue: string): string {
    if (!dateValue) return '';
    return dateValue.split('T')[0];
  }
}
