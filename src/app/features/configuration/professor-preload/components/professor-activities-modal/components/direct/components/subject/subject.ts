import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, forkJoin, map, of } from 'rxjs';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Label } from '../../../../../../../../../shared/components/form/label/label';
import {
  Option,
  Select,
} from '../../../../../../../../../shared/components/form/select/select';
import { InputField } from '../../../../../../../../../shared/components/form/input/input-field';
import { Button } from '../../../../../../../../../shared/ui/button/button';
import { Icon } from '../../../../../../../../../shared/ui/icon/icon';
import { TooltipComponent } from '../../../../../../../../../shared/ui/tooltip';
import { Checkbox } from '../../../../../../../../../shared/components/form/input/checkbox';
import { formatSentenceValue } from '../../../../../../../../../shared/utils/normalized-text.util';
import {
  SUBJECT_CODE_MAX_LENGTH,
  subjectCodeText,
} from '../../../../../../../../../shared/utils/subject-code.util';
import {
  buildSubjectGroupSelectOptions,
  formatSubjectGroupPeriod,
  formatSubjectGroupRegionalUnit,
} from '../../../../../../../../../shared/utils/subject-group-option.util';
import { ToastService } from '../../../../../../../../../core/service/toastService';
import { CoordinationService } from '../../../../../../data/coordination.service';
import { forNext } from '../../../../../../../../../core/utils/for-next.function';
import {
  ActivityHoursBounds,
  activityOwnHoursBounds,
  findHoursLimitViolation,
  hoursLimitMessage,
} from '../../../../../../model/hours-limit.model';
import {
  ActivityTypeNode,
  activityComponentKey,
} from '../../../../../../model/professor-activities.model';
import {
  ProfessorLoadDetailItem,
  SubjectActivityRow,
  scheduleTooltip,
  subjectRowsFromLoadDetails,
} from '../../../../../../model/professor-load-detail.model';
import {
  DetalleMateriaRequest,
  SaveDetailProfessorPreloadRequest,
} from '../../../../../../model/professor-activity-save.model';
import {
  PensumItem,
  ProgramItem,
  ScheduleValidationResult,
  SubjectComponentItem,
  SubjectGroupItem,
  SubjectItem,
  GroupScheduleItem,
} from '../../../../../../model/subject-catalog.model';

const EDUCATIONAL_PRACTICE_COMPONENT = 'PRACTICAEDUCATIVA';
const MIN_POSITIVE_HOURS = 0.01;
const MIN_HTML_HOURS = 0;

const NO_SCHEDULE_MESSAGE =
  'El grupo seleccionado no tiene horarios registrados en Académico. Puedes asignarlo, pero no se validará cruce de horario.';

const ALERT_TONE_CLASSES = {
  warning: {
    container:
      'border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300',
    icon: 'mt-0.5 shrink-0 text-warning-600 dark:text-warning-400',
  },
  error: {
    container:
      'border-error-200 bg-error-50 text-error-800 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-300',
    icon: 'mt-0.5 shrink-0 text-error-600 dark:text-error-400',
  },
} as const;

interface ScheduleAlertView {
  title: string;
  containerClass: string;
  iconClass: string;
  messages: string[];
}

interface ElectiveComponents {
  codigoMateriaPadre: string;
  components: SubjectComponentItem[];
}

@Component({
  selector: 'app-subject',
  imports: [ReactiveFormsModule, Label, Select, InputField, Button, Icon, Checkbox, TooltipComponent],
  templateUrl: './subject.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Subject {
  private readonly coordinationService = inject(CoordinationService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly activity = input.required<ActivityTypeNode>();
  readonly idCoordinacion = input<number | null>(null);
  readonly idUnidadRegional = input<number | null>(null);
  readonly idPeriodoUniversidad = input<number | null>(null);
  readonly idConvocatoria = input<number | null>(null);
  readonly idCargaDocente = input<number | null>(null);
  readonly savedDetails = input<ProfessorLoadDetailItem[]>([]);
  readonly activityTree = input<ActivityTypeNode[]>([]);
  readonly hoursLimit = input<number | null>(null);
  readonly readOnly = input(false);
  readonly hideAdd = input(false);
  readonly detailSaved = output<void>();

  readonly form = new FormGroup({
    idPrograma: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    idPensum: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    codigoMateria: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(SUBJECT_CODE_MAX_LENGTH)],
    }),
    codigoComponente: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(SUBJECT_CODE_MAX_LENGTH)],
    }),
    idGrupo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    idClaseSemanal: new FormControl<string[]>([], { nonNullable: true }),
    creditos: new FormControl<number | null>({ value: null, disabled: true }),
    cupoMaximo: new FormControl<number | null>({ value: null, disabled: true }),
    horasTotales: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
    horasExtras: new FormControl(false, { nonNullable: true }),
  });

  readonly addFormOpen = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);
  readonly allowScheduleConflict = signal(false);
  readonly activities = signal<SubjectActivityRow[]>([]);

  private readonly hiddenDetailIds = signal<number[]>([]);

  private readonly selectedProgramId = signal<number | null>(null);
  private readonly selectedPensumId = signal<number | null>(null);
  private readonly selectedSubjectCode = signal<string | null>(null);
  private readonly selectedComponentCode = signal<string | null>(null);
  private readonly selectedGroupId = signal<number | null>(null);
  private readonly selectedScheduleIds = signal<number[]>([]);
  private readonly currentHours = signal<number | null>(null);
  private readonly hoursTouched = signal(false);

  private readonly programsResource = rxResource({
    params: () => {
      const idCoordinacion = this.idCoordinacion();
      const idUnidadRegional = this.idUnidadRegional();
      const idPeriodoUniversidad = this.idPeriodoUniversidad();
      const idCargaDocente = this.idCargaDocente();
      if (
        idCoordinacion == null ||
        idUnidadRegional == null ||
        idPeriodoUniversidad == null ||
        idCargaDocente == null
      ) {
        return undefined;
      }

      return {
        idCoordinacion,
        idUnidadRegional,
        idPeriodoUniversidad,
        idCargaDocente,
      };
    },
    stream: ({ params }) =>
      this.coordinationService.listPrograms(
        params.idCoordinacion,
        params.idUnidadRegional,
        params.idPeriodoUniversidad,
        params.idCargaDocente,
      ),
    defaultValue: [] as ProgramItem[],
  });

  private readonly pensumsResource = rxResource({
    params: () => {
      const idPrograma = this.selectedProgramId();
      if (idPrograma == null) {
        return undefined;
      }

      return { idPrograma };
    },
    stream: ({ params }) => this.coordinationService.listPensums(params.idPrograma),
    defaultValue: [] as PensumItem[],
  });

  private readonly subjectsResource = rxResource({
    params: () => {
      const idPensum = this.selectedPensumId();
      if (idPensum == null) {
        return undefined;
      }

      return { idPensum, educationalPractice: this.isEducationalPractice() };
    },
    stream: ({ params }) =>
      params.educationalPractice
        ? this.coordinationService.listEducationalPracticeSubject(params.idPensum)
        : this.coordinationService.listSubjects(params.idPensum),
    defaultValue: [] as SubjectItem[],
  });

  private readonly componentsResource = rxResource({
    params: () => {
      if (this.subjectsResource.isLoading()) {
        return undefined;
      }

      const codes = this.subjectsResource
        .value()
        .filter((item) => item.esElectiva === true)
        .map((item) => subjectCodeText(item.codigoMateria))
        .filter((code): code is string => code != null);

      return codes.length ? { codes } : undefined;
    },
    stream: ({ params }) =>
      forkJoin(
        params.codes.map((codigoMateria) =>
          this.coordinationService
            .listSubjectComponents(codigoMateria)
            .pipe(
              map((components) => ({
                codigoMateriaPadre: codigoMateria,
                components,
              })),
            ),
        ),
      ),
    defaultValue: [] as ElectiveComponents[],
  });

  private readonly groupsResource = rxResource({
    params: () => {
      const idConvocatoria = this.idConvocatoria();
      const codigoMateria = this.groupSubjectCode();
      if (idConvocatoria == null || !codigoMateria) {
        return undefined;
      }

      return { idConvocatoria, codigoMateria };
    },
    stream: ({ params }) =>
      this.coordinationService.listSubjectGroups(params.idConvocatoria, params.codigoMateria),
    defaultValue: [] as SubjectGroupItem[],
  });

  private readonly scheduleResource = rxResource({
    params: () => {
      if (this.selectedSubject()?.esCompartida !== true) {
        return undefined;
      }

      const idGrupo = this.selectedGroupId();
      if (idGrupo == null) {
        return undefined;
      }

      return { idGrupo };
    },
    stream: ({ params }) => this.coordinationService.listGroupSchedule(params.idGrupo),
    defaultValue: [] as GroupScheduleItem[],
  });

  private readonly savedDetailsSignature = computed(() =>
    this.savedDetails()
      .map((detail) => detail.idDetalleCargaDocente)
      .join(','),
  );

  // Si la materia es compartida y listGroupSchedule ya vino vacío, evitamos otra petición HTTP.
  private readonly sharedGroupWithoutSchedule = computed(
    () =>
      this.selectedSubject()?.esCompartida === true &&
      this.selectedGroupId() != null &&
      !this.scheduleResource.isLoading() &&
      this.scheduleResource.value().length === 0,
  );

  // Valida cruces al elegir grupo (materias normales) o bloques horarios (compartidas).
  private readonly scheduleValidationResource = rxResource({
    params: () => {
      if (
        !this.addFormOpen() ||
        this.sharedGroupWithoutSchedule()
      ) {
        return undefined;
      }

      const idCargaDocente = this.idCargaDocente();
      const idGrupo = this.selectedGroupId();
      if (idCargaDocente == null || idGrupo == null) {
        return undefined;
      }

      const savedKey = this.savedDetailsSignature();
      if (this.showSchedule()) {
        if (this.scheduleResource.isLoading()) {
          return undefined;
        }
        const selected = this.selectedScheduleIds();
        if (selected.length === 0) {
          return undefined;
        }
        return { idCargaDocente, idGrupo, idsClaseSemanal: selected, savedKey };
      }

      return { idCargaDocente, idGrupo, idsClaseSemanal: [] as number[], savedKey };
    },
    stream: ({ params }) =>
      this.coordinationService
        .checkScheduleConflict(
          params.idCargaDocente,
          params.idGrupo,
          params.idsClaseSemanal,
        )
        .pipe(catchError(() => of(null as ScheduleValidationResult | null))),
    defaultValue: null as ScheduleValidationResult | null,
  });

  readonly isCheckingSchedule = computed(() =>
    this.scheduleValidationResource.isLoading(),
  );

  readonly scheduleValidation = computed<ScheduleValidationResult | null>(() => {
    if (this.addFormOpen() && this.sharedGroupWithoutSchedule()) {
      return {
        valido: true,
        sinHorario: true,
        mensaje: NO_SCHEDULE_MESSAGE,
        cruces: [],
      };
    }

    return this.scheduleValidationResource.value();
  });

  readonly hasScheduleConflict = computed(() => {
    const validation = this.scheduleValidation();
    return validation != null && !validation.valido && !validation.sinHorario;
  });

  readonly hasScheduleProblem = computed(
    () => this.hasScheduleConflict() && !this.allowScheduleConflict(),
  );

  readonly scheduleAlert = computed<ScheduleAlertView | null>(() => {
    const validation = this.scheduleValidation();
    if (validation == null || (validation.valido && !validation.sinHorario)) {
      return null;
    }

    const tone = validation.sinHorario ? ALERT_TONE_CLASSES.warning : ALERT_TONE_CLASSES.error;
    const messages = validation.cruces.length
      ? validation.cruces.map((cruce) => cruce.mensaje)
      : validation.mensaje
        ? [validation.mensaje]
        : [];

    return {
      title: validation.sinHorario
        ? 'Grupo sin horario registrado'
        : 'Cruce de horario detectado',
      containerClass: tone.container,
      iconClass: tone.icon,
      messages,
    };
  });

  readonly programOptions = computed<Option[]>(() =>
    this.toOptions(
      this.programsResource.value(),
      (item) => String(item.id),
      (item) => item.nombre?.trim() || 'Programa',
      (item) => item.codigo?.trim() || '',
    ),
  );

  readonly pensumOptions = computed<Option[]>(() =>
    this.toOptions(
      this.pensumsResource.value(),
      (item) => String(item.id),
      (item) => item.descripcion?.trim() || 'Pensum',
    ),
  );

  readonly subjectOptions = computed<Option[]>(() => this.buildSubjectOptions());

  readonly componentOptions = computed<Option[]>(() => {
    if (!this.showComponents() || this.componentsResource.isLoading()) {
      return [];
    }

    const codigoMateria = this.selectedSubjectCode();
    if (!codigoMateria) {
      return [];
    }

    const elective = this.componentsResource
      .value()
      .find((item) => item.codigoMateriaPadre === codigoMateria);

    return this.toOptions(
      (elective?.components ?? []).filter(
        (item) => subjectCodeText(item.materia?.codigoMateria) != null,
      ),
      (item) => subjectCodeText(item.materia?.codigoMateria) ?? '',
      (item) =>
        item.materia?.nombre?.trim() ||
        subjectCodeText(item.materia?.codigoMateria) ||
        'Componente',
      (item) => subjectCodeText(item.materia?.codigoMateria) ?? '',
    );
  });

  readonly groupOptions = computed<Option[]>(() => {
    if (!this.groupSubjectCode() || this.groupsResource.isLoading() || !this.groupsResource.hasValue()) {
      return [];
    }

    return buildSubjectGroupSelectOptions(this.groupsResource.value());
  });

  readonly selectedGroup = computed<SubjectGroupItem | null>(() => {
    const groupId = this.selectedGroupId();
    if (groupId == null || !this.groupsResource.hasValue()) {
      return null;
    }

    return this.groupsResource.value().find((item) => item.id === groupId) ?? null;
  });

  readonly selectedGroupPeriod = computed(() =>
    formatSubjectGroupPeriod(this.selectedGroup()?.periodo),
  );

  readonly selectedGroupRegionalUnit = computed(() =>
    formatSubjectGroupRegionalUnit(this.selectedGroup()?.unidadRegional),
  );

  readonly showComponents = computed(() => this.selectedSubject()?.esElectiva === true);

  readonly editableHoursBounds = computed<ActivityHoursBounds>(() =>
    this.isEducationalPractice()
      ? activityOwnHoursBounds(this.activity())
      : { minimo: null, maximo: null },
  );

  readonly canEditHours = computed<boolean>(() => !this.readOnly());

  readonly hoursMinAttr = computed<number | undefined>(() => {
    if (!this.canEditHours()) {
      return undefined;
    }

    return this.editableHoursBounds().minimo ?? MIN_HTML_HOURS;
  });

  readonly hoursMaxAttr = computed<number | undefined>(() => {
    if (!this.canEditHours()) {
      return undefined;
    }

    return this.editableHoursBounds().maximo ?? undefined;
  });

  readonly hoursErrorMessage = computed<string | null>(() => {
    if (!this.canEditHours()) {
      return null;
    }

    const horas = this.currentHours();
    const bounds = this.editableHoursBounds();
    if (horas == null || !Number.isFinite(horas)) {
      return 'Ingresa las horas.';
    }
    if (bounds.minimo != null && horas < bounds.minimo) {
      return `El mínimo de horas es ${bounds.minimo}.`;
    }
    if (bounds.minimo == null && horas <= 0) {
      return 'Las horas deben ser mayores a 0.';
    }
    if (bounds.maximo != null && horas > bounds.maximo) {
      return `El máximo de horas es ${bounds.maximo}.`;
    }
    return null;
  });

  readonly showHoursError = computed<boolean>(
    () => this.canEditHours() && this.hoursTouched() && this.hoursErrorMessage() != null,
  );

  readonly hoursHint = computed<string | undefined>(() => {
    if (this.showHoursError()) {
      return this.hoursErrorMessage() ?? undefined;
    }

    if (!this.canEditHours()) {
      return undefined;
    }

    const bounds = this.editableHoursBounds();
    if (bounds.minimo != null && bounds.maximo != null) {
      return `Rango permitido: ${bounds.minimo} a ${bounds.maximo} h`;
    }
    if (bounds.maximo != null) {
      return `Máximo permitido: ${bounds.maximo} h`;
    }
    if (bounds.minimo != null) {
      return `Mínimo permitido: ${bounds.minimo} h`;
    }
    return undefined;
  });

  readonly showSchedule = computed(
    () =>
      this.selectedSubject()?.esCompartida === true &&
      this.selectedGroupId() != null &&
      !this.sharedGroupWithoutSchedule(),
  );

  readonly scheduleOptions = computed<Option[]>(() => {
    if (!this.showSchedule() || this.scheduleResource.isLoading()) {
      return [];
    }

    const options: Option[] = [];
    forNext(this.scheduleResource.value(), (item) => {
      options.push({
        value: String(item.id),
        label: this.scheduleLabel(item),
      });
    });
    return options;
  });

  constructor() {
    effect(() => {
      const rows = subjectRowsFromLoadDetails(this.savedDetails(), this.activity().id);
      untracked(() => {
        const hidden = new Set(this.hiddenDetailIds());
        this.activities.set(
          rows.filter(
            (row) =>
              row.idDetalleCargaDocente == null || !hidden.has(row.idDetalleCargaDocente),
          ),
        );
      });
    });
    this.setupCascadeListeners();
    effect(() => {
      const subjects = this.subjectsResource.value();
      const code = this.selectedSubjectCode();
      if (!code) {
        return;
      }

      const subject = subjects.find(
        (item) => subjectCodeText(item.codigoMateria) === code,
      );
      if (subject && !this.canSelectSubject(subject)) {
        untracked(() => this.clearSubjectSelection());
      }
    });
    effect(() => {
      this.showSchedule();
      untracked(() => this.syncScheduleValidator());
    });
    effect(() => {
      const editable = this.canEditHours();
      const bounds = this.editableHoursBounds();
      untracked(() => this.syncHoursControl(editable, bounds));
    });
  }

  readonly hasDeletableActivities = computed(
    () =>
      !this.readOnly() &&
      this.activities().some((row) => this.canDeleteRow(row)),
  );

  canDeleteRow(row: SubjectActivityRow): boolean {
    if (this.readOnly() || row.idDetalleCargaDocente == null) {
      return false;
    }

    return !this.isForeignRow(row);
  }

  isForeignRow(row: SubjectActivityRow): boolean {
    const currentCoord = this.idCoordinacion();
    return (
      currentCoord != null &&
      row.idCoordinacion != null &&
      Number(row.idCoordinacion) !== Number(currentCoord)
    );
  }

  foreignCoordinationLabel(row: SubjectActivityRow): string {
    return this.sentence(row.nombreCoordinacion) || 'Otra coordinación';
  }

  toggleAddForm(): void {
    if (this.readOnly() || this.hideAdd()) {
      return;
    }

    this.addFormOpen.update((open) => !open);
  }

  cancelAddForm(): void {
    this.resetForm();
    this.addFormOpen.set(false);
  }

  onAddActivity(): void {
    if (this.readOnly() || this.hideAdd() || this.form.invalid || this.isSaving() || this.isCheckingSchedule()) {
      this.form.markAllAsTouched();
      this.hoursTouched.set(true);
      return;
    }

    if (this.hasScheduleProblem()) {
      const validation = this.scheduleValidation();
      this.toastService.show(
        validation?.mensaje || 'No es posible agregar esta materia por un cruce en el horario.',
        'error',
        'Cruce de horario',
      );
      return;
    }

    const request = this.buildSaveRequest();
    if (!request || this.blockedByHoursLimit(request.detalles)) {
      return;
    }

    this.isSaving.set(true);
    firstValueFrom(this.coordinationService.saveActivityDistribution(request))
      .then(() => {
        this.activities.update((items) => [...items, this.buildActivityRow()]);
        this.resetForm();
        this.addFormOpen.set(false);
        this.detailSaved.emit();
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => this.isSaving.set(false));
  }

  removeActivity(idDetalleCargaDocente: number | null): void {
    if (this.readOnly() || idDetalleCargaDocente == null || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    firstValueFrom(this.coordinationService.deleteDetailProfessorLoad(idDetalleCargaDocente))
      .then(() => {
        this.hiddenDetailIds.update((ids) =>
          ids.includes(idDetalleCargaDocente) ? ids : [...ids, idDetalleCargaDocente],
        );
        this.activities.update((items) =>
          items.filter((item) => item.idDetalleCargaDocente !== idDetalleCargaDocente),
        );
        this.detailSaved.emit();
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => this.isDeleting.set(false));
  }

  onHoursBlur(): void {
    if (this.canEditHours()) {
      this.hoursTouched.set(true);
    }
  }

  sentence(value: string | null | undefined): string {
    return formatSentenceValue(value);
  }

  isProgramDisabled(): boolean {
    return (
      this.idCoordinacion() == null ||
      this.idUnidadRegional() == null ||
      this.idPeriodoUniversidad() == null ||
      this.idCargaDocente() == null
    );
  }

  isPensumDisabled(): boolean {
    return this.selectedProgramId() == null;
  }

  isSubjectDisabled(): boolean {
    return this.selectedPensumId() == null;
  }

  isGroupDisabled(): boolean {
    return this.idConvocatoria() == null || !this.groupSubjectCode();
  }

  isScheduleDisabled(): boolean {
    return this.scheduleResource.isLoading();
  }

  private setupCascadeListeners(): void {
    this.form.controls.idPrograma.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedProgramId.set(this.toId(value));
        this.selectedPensumId.set(null);
        this.selectedSubjectCode.set(null);
        this.selectedComponentCode.set(null);
        this.resetFromPensum();
      });

    this.form.controls.idPensum.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedPensumId.set(this.toId(value));
        this.selectedSubjectCode.set(null);
        this.selectedComponentCode.set(null);
        this.resetFromSubject();
      });

    this.form.controls.codigoMateria.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        const child = this.findElectiveChild(value);
        this.resetFromGroup();

        if (child) {
          this.selectedSubjectCode.set(child.parentCode);
          this.selectedComponentCode.set(child.componentCode);

          this.form.patchValue({
            codigoMateria: child.parentCode,
            codigoComponente: child.componentCode,
          }, { emitEvent: false });
        } else {
          this.selectedSubjectCode.set(value || null);
          this.selectedComponentCode.set(null);
        }

        this.applySubjectTotals();
        this.syncComponentValidator();
        this.syncScheduleValidator();
      });

    this.form.controls.codigoComponente.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedComponentCode.set(value || null);
        this.resetGroupSelection();
        this.applySubjectTotals();
      });

    this.form.controls.idGrupo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedGroupId.set(this.toId(value));
        this.selectedScheduleIds.set([]);
        this.allowScheduleConflict.set(false);
        this.form.controls.idClaseSemanal.setValue([], { emitEvent: false });
        this.applyGroupCapacity(value);
        this.syncScheduleValidator();
      });

    this.form.controls.idClaseSemanal.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((values) => {
        const ids: number[] = [];
        forNext(values, (val) => {
          const parsed = Number(val);
          if (Number.isInteger(parsed)) {
            ids.push(parsed);
          }
        });
        this.selectedScheduleIds.set(ids);
        this.allowScheduleConflict.set(false);
      });

    this.form.controls.horasTotales.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        const parsed = value == null ? null : Number(value);
        this.currentHours.set(parsed != null && Number.isFinite(parsed) ? parsed : null);
      });
  }

  private resetFromPensum(): void {
    this.form.patchValue(
      {
        idPensum: '',
        codigoMateria: '',
        codigoComponente: '',
        idGrupo: '',
        idClaseSemanal: [],
        creditos: null,
        cupoMaximo: null,
        horasTotales: null,
      },
      { emitEvent: false },
    );
    this.currentHours.set(null);
    this.hoursTouched.set(false);
    this.clearSelectedGroup();
  }

  private resetFromSubject(): void {
    this.form.patchValue(
      {
        codigoMateria: '',
        codigoComponente: '',
        idGrupo: '',
        idClaseSemanal: [],
        creditos: null,
        cupoMaximo: null,
        horasTotales: null,
      },
      { emitEvent: false },
    );
    this.currentHours.set(null);
    this.hoursTouched.set(false);
    this.clearSelectedGroup();
  }

  private resetFromGroup(): void {
    this.form.patchValue(
      {
        codigoComponente: '',
        idGrupo: '',
        idClaseSemanal: [],
        cupoMaximo: null,
      },
      { emitEvent: false },
    );
    this.clearSelectedGroup();
  }

  private applySubjectTotals(): void {
    const subject = this.selectedSubject();
    const component = subject?.esElectiva === true ? this.selectedComponentSubject() : null;

    const componentCredits = component?.ponderacionAcademica;
    const creditos =
      componentCredits != null && componentCredits > 0
        ? componentCredits
        : (subject?.ponderacionAcademica ?? componentCredits ?? null);

    const componentHours = component?.horasDirectas;
    const horasTotales =
      componentHours != null && componentHours > 0
        ? componentHours
        : (subject?.horasDirectas ?? componentHours ?? null);

    this.form.patchValue(
      {
        creditos,
        horasTotales,
      },
      { emitEvent: false },
    );
    this.currentHours.set(horasTotales);
    this.hoursTouched.set(false);
  }

  private resetGroupSelection(): void {
    this.form.patchValue(
      {
        idGrupo: '',
        idClaseSemanal: [],
        cupoMaximo: null,
      },
      { emitEvent: false },
    );
    this.clearSelectedGroup();
  }

  private applyGroupCapacity(idGrupo: string): void {
    if (!idGrupo) {
      this.form.patchValue({ cupoMaximo: null }, { emitEvent: false });
      return;
    }

    const group = this.groupsResource.value().find((item) => String(item.id) === idGrupo);
    this.form.patchValue({ cupoMaximo: group?.capacidad ?? null }, { emitEvent: false });
  }

  private clearSubjectSelection(): void {
    this.selectedSubjectCode.set(null);
    this.selectedComponentCode.set(null);
    this.form.patchValue(
      {
        codigoMateria: '',
        codigoComponente: '',
        idGrupo: '',
        idClaseSemanal: [],
        creditos: null,
        cupoMaximo: null,
        horasTotales: null,
      },
      { emitEvent: false },
    );
    this.currentHours.set(null);
    this.hoursTouched.set(false);
    this.syncComponentValidator();
    this.clearSelectedGroup();
  }

  private resetForm(): void {
    this.form.reset({
      idPrograma: '',
      idPensum: '',
      codigoMateria: '',
      codigoComponente: '',
      idGrupo: '',
      idClaseSemanal: [],
      creditos: null,
      cupoMaximo: null,
      horasTotales: null,
      horasExtras: false,
    });
    this.form.controls.creditos.disable({ emitEvent: false });
    this.form.controls.cupoMaximo.disable({ emitEvent: false });
    this.selectedProgramId.set(null);
    this.selectedPensumId.set(null);
    this.selectedSubjectCode.set(null);
    this.selectedComponentCode.set(null);
    this.selectedGroupId.set(null);
    this.selectedScheduleIds.set([]);
    this.currentHours.set(null);
    this.hoursTouched.set(false);
    this.allowScheduleConflict.set(false);
    this.syncComponentValidator();
    this.syncScheduleValidator();
  }

  private syncHoursControl(editable: boolean, bounds: ActivityHoursBounds): void {
    const control = this.form.controls.horasTotales;
    if (!editable) {
      control.clearValidators();
      control.disable({ emitEvent: false });
      control.updateValueAndValidity({ emitEvent: false });
      return;
    }

    const validators = [
      Validators.required,
      Validators.min(bounds.minimo ?? MIN_POSITIVE_HOURS),
    ];
    if (bounds.maximo != null) {
      validators.push(Validators.max(bounds.maximo));
    }

    control.setValidators(validators);
    control.enable({ emitEvent: false });
    control.updateValueAndValidity({ emitEvent: false });
  }

  private blockedByHoursLimit(detalles: { idTipoActividad: number; horas: number }[]): boolean {
    const violation = findHoursLimitViolation({
      tree: this.activityTree(),
      linkageLimit: this.hoursLimit(),
      saved: this.savedDetails(),
      additions: detalles,
    });
    if (!violation) {
      return false;
    }

    this.toastService.show(hoursLimitMessage(violation), 'error', 'Límite de horas');
    return true;
  }

  private buildSaveRequest(): SaveDetailProfessorPreloadRequest | null {
    const idCargaDocente = this.idCargaDocente();
    const idCoordinacion = this.idCoordinacion();
    const idUnidadRegional = this.idUnidadRegional();
    const subject = this.selectedSubject();
    const value = this.form.getRawValue();
    const idPrograma = this.toId(value.idPrograma);
    const idGrupo = this.toId(value.idGrupo);
    const horas = Number(value.horasTotales);

    if (
      idCargaDocente == null ||
      idCoordinacion == null ||
      idUnidadRegional == null ||
      subject == null ||
      idPrograma == null ||
      idGrupo == null ||
      horas == null ||
      !Number.isFinite(Number(horas)) ||
      Number(horas) <= 0
    ) {
      return null;
    }

    const component = this.selectedComponentSubject();
    if (subject.esElectiva === true && component == null) {
      return null;
    }

    const idCentroCosto = this.selectedProgram()?.centroCosto?.id ?? null;
    const materia = this.toMateriaRequest(
      subject.esElectiva === true ? component : subject,
      idCentroCosto,
    );
    const materiaBanco =
      subject.esElectiva === true
        ? this.toMateriaRequest(subject, idCentroCosto)
        : null;
    const idsClaseSemanal = this.extractSelectedScheduleIds(subject);
    const idPensum = this.toId(value.idPensum);
    const data = this.buildScheduleData(idsClaseSemanal, idPensum);
    if (
      !materia ||
      (subject.esElectiva === true && !materiaBanco) ||
      (subject.esCompartida === true && idsClaseSemanal.length === 0 && !this.sharedGroupWithoutSchedule())
    ) {
      return null;
    }

    return {
      idCargaDocente,
      detalles: [
        {
          idTipoActividad: this.activity().id,
          horas: Number(horas),
          idCoordinacion,
          idUnidadRegional,
          idPrograma,
          idGrupo,
          materia,
          materiaBanco,
          extras: value.horasExtras ? '1' : '0',
          data,
        },
      ],
    };
  }

  private selectedComponentSubject(): SubjectItem | null {
    const code = this.selectedComponentCode();
    if (!code) {
      return null;
    }

    for (const elective of this.componentsResource.value()) {
      const component = elective.components.find(
        (item) => subjectCodeText(item.materia?.codigoMateria) === code,
      );

      if (component?.materia) {
        return component.materia;
      }
    }

    return null;
  }

  private toMateriaRequest(
    subject: SubjectItem | null,
    idCentroCosto: number | null,
  ): DetalleMateriaRequest | null {
    const codigoMateria = subjectCodeText(subject?.codigoMateria);
    if (!codigoMateria) {
      return null;
    }

    return {
      codigoMateria,
      idCentroCosto,
    };
  }

  private selectedProgram(): ProgramItem | null {
    const idPrograma = this.selectedProgramId();
    if (idPrograma == null) {
      return null;
    }

    return this.programsResource.value().find((item) => item.id === idPrograma) ?? null;
  }

  private buildActivityRow(): SubjectActivityRow {
    const value = this.form.getRawValue();

    return {
      id: `subject-${Date.now()}`,
      idDetalleCargaDocente: null,
      idCoordinacion: this.idCoordinacion(),
      programa: this.optionLabel(this.programOptions(), value.idPrograma),
      pensum: this.optionLabel(this.pensumOptions(), value.idPensum),
      materia: this.optionLabel(this.subjectOptions(), value.codigoMateria),
      componente: value.codigoComponente
        ? this.optionLabel(this.componentOptions(), value.codigoComponente)
        : '',
      grupo: value.idGrupo
        ? (this.selectedGroup()?.nombre?.trim() || this.optionLabel(this.groupOptions(), value.idGrupo))
        : '',

      groupPeriod: this.selectedGroupPeriod(),

      creditos: value.creditos,
      cupoMaximo: value.cupoMaximo,
      horasTotales: value.horasTotales,
      horasExtras: value.horasExtras,
      esCompartida: this.selectedSubject()?.esCompartida === true,
      horarioTooltip: scheduleTooltip(this.selectedSchedules()),
    };
  }

  private isEducationalPractice(): boolean {
    return activityComponentKey(this.activity().componente) === EDUCATIONAL_PRACTICE_COMPONENT;
  }

  private selectedSubject(): SubjectItem | null {
    const code = this.selectedSubjectCode();
    if (!code) {
      return null;
    }

    return (
      this.subjectsResource.value().find((item) => subjectCodeText(item.codigoMateria) === code) ??
      null
    );
  }

  private groupSubjectCode(): string | null {
    if (this.selectedSubject()?.esElectiva === true) {
      return this.selectedComponentCode();
    }

    return this.selectedSubjectCode();
  }

  private syncComponentValidator(): void {
    const control = this.form.controls.codigoComponente;
    if (this.selectedSubject()?.esElectiva === true) {
      control.setValidators([
        Validators.required,
        Validators.maxLength(SUBJECT_CODE_MAX_LENGTH),
      ]);
    } else {
      control.setValidators([Validators.maxLength(SUBJECT_CODE_MAX_LENGTH)]);
    }

    control.updateValueAndValidity({ emitEvent: false });
  }

  private syncScheduleValidator(): void {
    const control = this.form.controls.idClaseSemanal;
    if (this.showSchedule()) {
      control.setValidators([Validators.required]);
    } else {
      control.clearValidators();
    }

    control.updateValueAndValidity({ emitEvent: false });
  }

  private clearSelectedGroup(): void {
    this.selectedGroupId.set(null);
    this.selectedScheduleIds.set([]);
    this.allowScheduleConflict.set(false);
    this.syncScheduleValidator();
  }

  private selectedSchedules(): GroupScheduleItem[] {
    const selected = new Set(this.form.controls.idClaseSemanal.value);
    const items: GroupScheduleItem[] = [];
    forNext(this.scheduleResource.value(), (item) => {
      if (selected.has(String(item.id))) {
        items.push(item);
      }
    });
    return items;
  }

  private extractSelectedScheduleIds(subject: SubjectItem): number[] {
    if (subject.esCompartida !== true) {
      return [];
    }

    const idsClaseSemanal: number[] = [];
    forNext(this.form.controls.idClaseSemanal.value, (value) => {
      const id = Number(value);
      if (!Number.isInteger(id)) {
        return;
      }

      idsClaseSemanal.push(id);
    });
    return idsClaseSemanal;
  }

  private buildScheduleData(idsClaseSemanal: number[], idPensum: number | null): string | null {
    const payload: Record<string, unknown> = {};
    if (idPensum != null) {
      payload['idPensum'] = idPensum;
    }
    if (idsClaseSemanal.length > 0) {
      payload['idsClaseSemanal'] = idsClaseSemanal;
    }
    if (this.hasScheduleConflict() && this.allowScheduleConflict()) {
      payload['crucePermitido'] = true;
    }

    return Object.keys(payload).length > 0 ? JSON.stringify(payload) : null;
  }

  private scheduleLabel(item: GroupScheduleItem): string {
    const day = this.dayName(item.dia);
    const from = item.bloqueInicial?.horaInicio?.trim() || item.bloqueInicial?.nombre?.trim() || '';
    const to = item.bloqueFinal?.horaFinal?.trim() || item.bloqueFinal?.nombre?.trim() || '';
    const hours = from && to ? `${from} - ${to}` : from || to || 'Horario';
    return day ? `${day} · ${hours}` : hours;
  }

  private dayName(day: number | null): string {
    const names = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    if (day == null || day < 1 || day > 7) {
      return '';
    }

    return names[day];
  }

  private canSelectSubject(subject: SubjectItem): boolean {
    return subject.tieneGrupo === true || subject.esElectiva === true;
  }

  private buildSubjectOptions(): Option[] {
    const subjects = this.subjectsResource
      .value()
      .filter((item) => subjectCodeText(item.codigoMateria) != null)
      .sort((left, right) => {
        const leftPeriod = left.periodo ?? 0;
        const rightPeriod = right.periodo ?? 0;
        if (leftPeriod !== rightPeriod) {
          return leftPeriod - rightPeriod;
        }

        return (left.nombre ?? '').localeCompare(right.nombre ?? '', 'es-CO');
      });

    return subjects.map((item) => {
      const codigoMateria = subjectCodeText(item.codigoMateria) ?? '';

      const elective = this.componentsResource
        .value()
        .find((entry) => entry.codigoMateriaPadre === codigoMateria);
      
      const children: Option[] = (elective?.components ?? [])
        .filter((component) =>
          subjectCodeText(component.materia?.codigoMateria) != null,
        )
        .map((component) => ({
          value: subjectCodeText(component.materia?.codigoMateria) ?? '',
          label:
            component.materia?.nombre?.trim() ||
            subjectCodeText(component.materia?.codigoMateria) ||
            'Componente',
          badge: subjectCodeText(component.materia?.codigoMateria) ?? '',
        }));

      return {
        value: codigoMateria,
        label: item.nombre?.trim() || codigoMateria,
        description: item.unidadRegional?.trim().toLowerCase(),
        badge: item.codigoMateria,
        group: item.periodo != null ? `Semestre ${item.periodo}` : undefined,
        disabled: !this.canSelectSubject(item),
        children: children.length ? children : undefined,
      };
    });
  }

  private findElectiveChild(code: string): { parentCode: string; componentCode: string } | null {
    for (const option of this.subjectOptions()) {
      const child = option.children?.find((item) => item.value === code);

      if (child) {
        return {
          parentCode: option.value,
          componentCode: child.value,
        };
      }
    }

    return null;
  }

  private toOptions<T>(
    items: T[],
    resolveValue: (item: T) => string,
    resolveLabel: (item: T) => string,
    resolveBadge?: (item: T) => string | undefined,
  ): Option[] {
    return [...items]
      .sort((left, right) => resolveLabel(left).localeCompare(resolveLabel(right), 'es-CO'))
      .map((item) => ({
        value: resolveValue(item),
        label: resolveLabel(item),
        badge: resolveBadge?.(item),
      }));
  }

  private optionLabel(options: Option[], value: string): string {
    for (const option of options) {
      if (option.value === value) {
        return option.label;
      }

      const child = option.children?.find(
        (item) => item.value === value,
      );

      if (child) {
        return child.label;
      }
    }

    return value;
  }

  private toId(value: string): number | null {
    if (!value) {
      return null;
    }

    const id = Number(value);
    return Number.isInteger(id) ? id : null;
  }
}
