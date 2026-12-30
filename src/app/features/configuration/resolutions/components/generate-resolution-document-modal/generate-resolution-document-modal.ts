
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Button } from '../../../../../shared/ui/button/button';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Modal } from '../../../../../shared/ui/modal/modal';
import { Option, Select } from '../../../../../shared/components/form/select/select';
import { Checkbox } from '../../../../../shared/components/form/input/checkbox';

import {
  professorLoadDisplayName,
} from '../../../professor-preload/model/professor-load.model';

import {
  ResolutionLinkageTypeWithProfessorsItem,
  ResolutionProfessorLoadItem,
  GenerateResolutionDocumentPayload,
} from '../../model/resolutions.model';
import { Label } from '../../../../../shared/components/form/label/label';
import { InputField } from '../../../../../shared/components/form/input/input-field';
import { DatePicker } from '../../../../../shared/components/form/date-picker/date-picker';
import { DateRangePicker } from '../../../../../shared/components/form/date-range-picker/date-range-picker';
import { ResolutionsService } from '../../data/resolutions.service';
import { firstValueFrom } from 'rxjs';

type SignatureForm = FormGroup<{
  rol: FormControl<string>;
  nombre: FormControl<string>;
  funcion: FormControl<string|null>;
  rutaArchivo: FormControl<string | null>;
}>;

type ProfessorDateForm = FormGroup<{
  idCargaDocente: FormControl<number>;
  fechaInicio: FormControl<string>;
  fechaFin: FormControl<string>;
}>;

type ResolutionDateGroup = {
  fechaExpedicion: string;
  docentes: ResolutionProfessorLoadItem[];
};

type ResolutionTreeGroup = {
  numeroResolucion: string;
  fechas: ResolutionDateGroup[];
};

type SelectionState = 'none' | 'some' | 'all';

@Component({
  selector: 'app-generate-resolution-document-modal',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Modal,
    Button,
    Icon,
    Select,
    Checkbox,
    Label,
    InputField,
    DatePicker,
    DateRangePicker
],
  templateUrl: './generate-resolution-document-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GenerateResolutionDocumentModal {
  private readonly resolutionsService = inject(ResolutionsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isOpen = input(false);
  readonly isSubmitting = input(false);
  readonly professors = input<ResolutionProfessorLoadItem[]>([]);
  readonly linkageTypes = input<ResolutionLinkageTypeWithProfessorsItem[]>([]);

  readonly close = output<void>();
  readonly accept = output<GenerateResolutionDocumentPayload>();

  readonly templateOptions: Option[] = [
    {
      value: 'seleccion-meritos-catedra',
      label: 'SELECCIÓN POR MERITOS CAT',
    },
    {
      value: 'seleccion-meritos-ocasional',
      label: 'SELECCIÓN POR MERITOS OCA',
    },
    {
      value: 'paragrafo-unico-catedra',
      label: 'POR PARÁGRAFO ÚNICO CAT',
    },
    {
      value: 'paragrafo-unico-ocasional',
      label: 'POR PARÁGRAFO ÚNICO OCA',
    },
    {
      value: 'masivo-catedra',
      label: 'MASIVO CAT',
    },
    {
      value: 'masivo-ocasional',
      label: 'MASIVO OCA',
    },
    {
      value: 'coordinador-ocasional',
      label: 'COORDINADOR OCA',
    },
    {
      value: 'aspu-catedra',
      label: 'ASPU CAT',
    },
    {
      value: 'aspu-ocasional',
      label: 'ASPU OCA',
    },
    {
      value: 'continua-ciup-oca',
      label: 'CONTINUA CIUP OCA',
    }
  ];

  readonly catalogsResource = rxResource({
    params: () => (this.isOpen() ? {} : undefined),
    stream: () => this.resolutionsService.getCatalogs(),
    defaultValue: {
      tipos: [],
      entidades: [],
    },
  });

  readonly generalNormTypeOptions = computed<Option[]>(() =>
    this.catalogsResource.value().tipos.map((item) => ({
      value: String(item.id),
      label: item.label,
    })),
  );

  readonly issuingEntityOptions = computed<Option[]>(() =>
    this.catalogsResource.value().entidades.map((item) => ({
      value: String(item.id),
      label: item.label,
    })),
  );

  readonly isLoadingCatalogs = computed(() =>
    this.catalogsResource.isLoading(),
  );

  readonly isAspuTemplate = computed(() =>
    ['aspu-catedra', 'aspu-ocasional'].includes(
      this.selectedTemplate(),
    ),
  );

  readonly isCiupTemplate = computed(() =>
    this.selectedTemplate() === 'continua-ciup-oca',
  );

  readonly form = new FormGroup({
    nombrePlantilla: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    anioVigencia: new FormControl<number | null>(
      null,
      [
        Validators.required,
        Validators.min(1),
      ],
    ),

    idTipoNormaGeneral: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    idEntidadEmisora: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    fechaRectoral: new FormControl('', {
      nonNullable: true,
    }),

    numeroRectoral: new FormControl('', {
      nonNullable: true,
    }),

    adicionalRectoral: new FormControl('', {
      nonNullable: true,
    }),

    fechaNegociaciones: new FormControl('', {
      nonNullable: true,
    }),

    fechaVinculoInvestigadores: new FormControl('', {
      nonNullable: true,
    }),

    numeroVinculoInvestigadores: new FormControl('', {
      nonNullable: true,
    }),

    fechaVinculacionInvestigadores: new FormControl('', {
      nonNullable: true,
    }),

    fechaCiarp: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    numeroCiarp: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    fechaCdp: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    numeroCdp: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    descripcion: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(2000),
      ],
    }),
  });

  readonly isFormValid = signal(this.form.valid);
  readonly areSignaturesValid = signal(false);
  readonly selectedTemplate = signal('');
  readonly signatures = new FormArray<SignatureForm>([]);
  readonly professorDates = new FormArray<ProfessorDateForm>([]);

  readonly expandedProfessorIds = signal<Set<number>>(new Set());
  readonly selectedProfessorIds = signal<Set<number>>(new Set());

  readonly isUploadingSignature = signal(false);
  readonly isDeletingSignature = signal(false);

  readonly selectedCount = computed(
    () => this.selectedProfessorIds().size,
  );

  readonly selectedProfessors = computed(() => {
    const selectedIds = this.selectedProfessorIds();

    return this.professors().filter(
      (professor) =>
        professor.idCargaDocente != null &&
        selectedIds.has(professor.idCargaDocente),
    );
  });

  readonly allProfessorsSelected = computed(() => {
    const professors = this.professors().filter(
      (professor) => professor.idCargaDocente != null,
    );

    return (
      professors.length > 0 &&
      professors.every((professor) =>
        this.selectedProfessorIds().has(
          professor.idCargaDocente!,
        ),
      )
    );
  });

  readonly resolutionTree = computed<ResolutionTreeGroup[]>(() => {
    const resolutions = new Map<
      string,
      Map<string, ResolutionProfessorLoadItem[]>
    >();

    for (const professor of this.professors()) {
      const number = professor.resolucion.numeroResolucion?.trim();
      const issueDate = this.normalizeDate(professor.resolucion.fechaExpedicion);

      if (!number || !issueDate) {
        continue;
      }

      if (!resolutions.has(number)) {
        resolutions.set(number, new Map());
      }

      const dates = resolutions.get(number)!;

      if (!dates.has(issueDate)) {
        dates.set(issueDate, []);
      }

      dates.get(issueDate)!.push(professor);
    }

    return Array.from(resolutions.entries())
      .map(([numeroResolucion, dates]) => ({
        numeroResolucion,
        fechas: Array.from(dates.entries())
          .map(([fechaExpedicion, docentes]) => ({
            fechaExpedicion,
            docentes,
          }))
          .sort((a, b) =>
            a.fechaExpedicion.localeCompare(b.fechaExpedicion),
          ),
      }))
      .sort((a, b) =>
        a.numeroResolucion.localeCompare(b.numeroResolucion),
      );
  });

  readonly professorsWithoutResolutionData = computed(() =>
    this.professors().filter((professor) => {
      const number = professor.resolucion.numeroResolucion?.trim();
      const issueDate = this.normalizeDate(professor.resolucion.fechaExpedicion);

      return !number || !issueDate;
    }),
  );
  
  readonly validationMessage = signal('');

  readonly hasInvalidProfessorData = computed(
    () => this.professorsWithoutResolutionData().some(
      (professor) =>
        professor.idCargaDocente != null &&
        this.selectedProfessorIds().has(professor.idCargaDocente),
    ),
  );

  readonly selectedResolutionNumbers = computed(() =>
    new Set(
      this.selectedProfessors().map(
        (professor) =>
          professor.resolucion.numeroResolucion?.trim() ?? '',
      ),
    ),
  );

  readonly selectedIssueDates = computed(() =>
    new Set(
      this.selectedProfessors().map(
        (professor) =>
          this.normalizeDate(professor.resolucion.fechaExpedicion),
      ),
    ),
  );

  readonly canGenerate = computed(() => {
    const professors = this.professors();
    const selectedIds = this.selectedProfessorIds();

    const selected = professors.filter(
      (professor) =>
        professor.idCargaDocente != null &&
        selectedIds.has(professor.idCargaDocente),
    );

    if (
      !this.isFormValid() ||
      !this.areSignaturesValid() ||
      selected.length === 0 ||
      this.hasInvalidProfessorData()
    ) {
      return false;
    }

    const resolutionNumbers = new Set(
      selected.map(
        (professor) =>
          professor.resolucion.numeroResolucion?.trim() ?? '',
      ),
    );

    const issueDates = new Set(
      selected.map(
        (professor) =>
          this.normalizeDate(professor.resolucion.fechaExpedicion),
      ),
    );

    return (
      resolutionNumbers.size === 1 &&
      !resolutionNumbers.has('') &&
      issueDates.size === 1 &&
      !issueDates.has('') &&
      this.areSelectedProfessorDatesValid()
    );
  });

  readonly isSignatureBusy = computed(
    () => this.isUploadingSignature() || this.isDeletingSignature(),
  );

  private initialized = false;
  constructor() {
    this.form.statusChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.isFormValid.set(this.form.valid);
      });
    
    this.signatures.statusChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.areSignaturesValid.set(this.signatures.valid);
      });
    
    this.form.controls.nombrePlantilla.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((template) => {
        this.selectedTemplate.set(template);
        this.configureSpecificTemplateValidators();
        this.isFormValid.set(this.form.valid);
      });

    effect(() => {
      const isOpen = this.isOpen();

      if (!isOpen) {
        this.initialized = false;
        return;
      }

      if (!this.initialized) {
        this.initializeForm();
        this.initialized = true;
      }
    });

    effect(() => {
      if (!this.isOpen()) {
        return;
      }

      const professors = this.professors();

      this.initializeProfessorDates(professors);
      this.initializeSelection(professors);

      this.expandedProfessorIds.set(new Set());
      this.validationMessage.set('');
    });
  }
  
  private initializeForm(): void {
    this.form.reset({
      nombrePlantilla: '',
      anioVigencia: new Date().getFullYear(),
      idTipoNormaGeneral: '',
      idEntidadEmisora: '',
      fechaRectoral: '',
      numeroRectoral: '',
      adicionalRectoral: '',
      fechaNegociaciones: '',
      fechaVinculoInvestigadores: '',
      numeroVinculoInvestigadores: '',
      fechaVinculacionInvestigadores: '',
      fechaCiarp: '',
      numeroCiarp: '',
      fechaCdp: '',
      numeroCdp: '',
      descripcion: '',
    });
    this.signatures.clear();
    this.selectedTemplate.set('');

    this.form.markAsPristine();
    this.form.markAsUntouched();
    
    this.configureSpecificTemplateValidators();
  }

  private initializeSelection(
    professors: ResolutionProfessorLoadItem[],
  ): void {
    this.selectedProfessorIds.set(
      new Set(
        professors
          .map((professor) => professor.idCargaDocente)
          .filter((id): id is number => id != null),
      ),
    );
  }

  private initializeProfessorDates(
    professors: ResolutionProfessorLoadItem[],
  ): void {
    this.professorDates.clear();

    for (const professor of professors) {
      const id = professor.idCargaDocente;

      if (id == null) {
        continue;
      }

      this.professorDates.push(
        this.createProfessorDateForm(
          id,
          professor.resolucion.fechaInicio,
          professor.resolucion.fechaFin,
        ),
      );
    }
  }

  private createSignatureForm(
    rol = '',
    nombre = '',
    funcion = '',
  ): SignatureForm {
    return new FormGroup({
      rol: new FormControl(rol, {
        nonNullable: true,
        validators: [Validators.required],
      }),

      nombre: new FormControl(nombre, {
        nonNullable: true,
        validators: [Validators.required],
      }),

      funcion: new FormControl(funcion),
      rutaArchivo: new FormControl<string | null>(null),
    });
  }

  addSignature(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.signatures.push(this.createSignatureForm());
    this.areSignaturesValid.set(this.signatures.valid);
  }

  private validateSignatures(): boolean {
    this.signatures.markAllAsTouched();

    if (this.signatures.invalid) {
      this.validationMessage.set(
        'Completa todos los campos de las firmas agregadas.',
      );

      return false;
    }

    return true;
  }

  private createProfessorDateForm(
    idCargaDocente: number,
    fechaInicio: string | null,
    fechaFin: string | null,
  ): ProfessorDateForm {
    return new FormGroup({
      idCargaDocente: new FormControl(idCargaDocente, {
        nonNullable: true,
      }),

      fechaInicio: new FormControl(
        this.normalizeDate(fechaInicio),
        {
          nonNullable: true,
          validators: [Validators.required],
        },
      ),

      fechaFin: new FormControl(
        this.normalizeDate(fechaFin),
        {
          nonNullable: true,
          validators: [Validators.required],
        },
      ),
    });
  }

  professorDisplayName(
    professor: ResolutionProfessorLoadItem,
  ): string {
    return professorLoadDisplayName(professor);
  }

  professorLinkageType(
    professor: ResolutionProfessorLoadItem,
  ): ResolutionLinkageTypeWithProfessorsItem | null {
    return (
      this.linkageTypes().find((linkageType) =>
        linkageType.docentes?.some(
          (item) =>
            item.idCargaDocente === professor.idCargaDocente,
        ),
      ) ?? null
    );
  }

  professorClassification(
    professor: ResolutionProfessorLoadItem,
  ): string {
    return (
      this.professorLinkageType(professor)
        ?.clasificacionDocente?.descripcion || 'No asignada'
    );
  }

  professorDedication(
    professor: ResolutionProfessorLoadItem,
  ): string {
    return (
      this.professorLinkageType(professor)
        ?.dedicacionDocente?.descripcion || 'No asignada'
    );
  }

  isProfessorSelected(
    professor: ResolutionProfessorLoadItem,
  ): boolean {
    const id = professor.idCargaDocente;

    return id != null && this.selectedProfessorIds().has(id);
  }

  toggleProfessor(
    professor: ResolutionProfessorLoadItem,
    checked: boolean,
  ): void {
    const id = professor.idCargaDocente;

    if (id == null || this.isSubmitting()) {
      return;
    }

    this.selectedProfessorIds.update((current) => {
      const next = new Set(current);

      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }

      return next;
    });

    this.validationMessage.set('');
  }

  toggleAllProfessors(checked: boolean): void {
    if (this.isSubmitting()) {
      return;
    }

    if (!checked) {
      this.selectedProfessorIds.set(new Set());
      this.validationMessage.set('');
      return;
    }

    this.initializeSelection(this.professors());
    this.validationMessage.set('');
  }

  resolutionSelectionState(
    resolution: ResolutionTreeGroup,
  ): SelectionState {
    const professors = resolution.fechas.flatMap(
      (date) => date.docentes,
    );

    return this.getSelectionState(professors);
  }

  toggleResolution(
    resolution: ResolutionTreeGroup,
    checked: boolean,
  ): void {
    const professors = resolution.fechas.flatMap(
      (date) => date.docentes,
    );

    this.updateGroupSelection(professors, checked);
  }

  dateSelectionState(
    dateGroup: ResolutionDateGroup,
  ): SelectionState {
    return this.getSelectionState(dateGroup.docentes);
  }

  toggleDateGroup(
    dateGroup: ResolutionDateGroup,
    checked: boolean,
  ): void {
    this.updateGroupSelection(dateGroup.docentes, checked);
  }

  private getSelectionState(
    professors: ResolutionProfessorLoadItem[],
  ): SelectionState {
    const ids = professors
      .map((professor) => professor.idCargaDocente)
      .filter((id): id is number => id != null);

    if (!ids.length) {
      return 'none';
    }

    const selected = this.selectedProfessorIds();
    const count = ids.filter((id) => selected.has(id)).length;

    if (count === 0) {
      return 'none';
    }
    if (count === ids.length) {
      return 'all';
    }
    return 'some';
  }

  private updateGroupSelection(
    professors: ResolutionProfessorLoadItem[],
    checked: boolean,
  ): void {
    if (this.isSubmitting()) {
      return;
    }

    this.selectedProfessorIds.update((current) => {
      const next = new Set(current);

      for (const professor of professors) {
        const id = professor.idCargaDocente;

        if (id == null) {
          continue;
        }

        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }

      return next;
    });

    this.validationMessage.set('');
  }

  toggleProfessorDates(id: number): void {
    this.expandedProfessorIds.update((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  isProfessorDatesExpanded(id: number): boolean {
    return this.expandedProfessorIds().has(id);
  }

  professorDateForm(id: number): ProfessorDateForm | null {
    return (
      this.professorDates.controls.find(
        (control) =>
          control.controls.idCargaDocente.value === id,
      ) ?? null
    );
  }

  private areSelectedProfessorDatesValid(): boolean {
    const selectedIds = this.selectedProfessorIds();

    for (const form of this.professorDates.controls) {
      const id = form.controls.idCargaDocente.value;

      if (!selectedIds.has(id)) {
        continue;
      }

      const { fechaInicio, fechaFin } = form.getRawValue();

      if (!fechaInicio || !fechaFin) {
        return false;
      }

      if (fechaInicio > fechaFin) {
        return false;
      }
    }

    return true;
  }

  private validateSelectedResolution(): boolean {
    const selected = this.selectedProfessors();

    if (!selected.length) {
      this.validationMessage.set(
        'Selecciona al menos un docente.',
      );

      return false;
    }

    const numbers = new Set(
      selected.map((professor) =>
        professor.resolucion.numeroResolucion?.trim(),
      ),
    );

    if (numbers.size !== 1 || numbers.has(undefined) || numbers.has('')) {
      this.validationMessage.set(
        'Los docentes seleccionados deben pertenecer a una misma resolución.',
      );

      return false;
    }

    const dates = new Set(
      selected.map((professor) =>
        this.normalizeDate(professor.resolucion.fechaExpedicion),
      ),
    );

    if (dates.size !== 1 || dates.has('')) {
      this.validationMessage.set(
        'Los docentes seleccionados deben tener la misma fecha de expedición.',
      );

      return false;
    }

    return true;
  }

  private validateProfessorDates(): boolean {
    const selectedIds = this.selectedProfessorIds();

    for (const form of this.professorDates.controls) {
      const id = form.controls.idCargaDocente.value;

      if (!selectedIds.has(id)) {
        continue;
      }

      form.markAllAsTouched();

      const { fechaInicio, fechaFin } = form.getRawValue();

      if (!fechaInicio || !fechaFin) {
        this.validationMessage.set(
          'Completa la fecha de inicio y la fecha de fin de todos los docentes seleccionados.',
        );

        return false;
      }

      if (fechaInicio > fechaFin) {
        this.validationMessage.set(
          'La fecha de inicio no puede ser posterior a la fecha de fin.',
        );

        return false;
      }
    }

    return true;
  }

  private validateProfessorResolutionData(): boolean {
    if (this.hasInvalidProfessorData()) {
      this.validationMessage.set(
        'Uno o más docentes seleccionados no tienen número de resolución o fecha de expedición.',
      );

      return false;
    }

    return true;
  }

  private configureSpecificTemplateValidators(): void {
    const isAspu = this.isAspuTemplate();
    const isCiup = this.isCiupTemplate();

    const sharedControls = [
      this.form.controls.fechaRectoral,
      this.form.controls.numeroRectoral,
      this.form.controls.adicionalRectoral,
    ];

    const aspuControls = [
      this.form.controls.fechaNegociaciones,
    ];

    const ciupControls = [
      this.form.controls.fechaVinculoInvestigadores,
      this.form.controls.numeroVinculoInvestigadores,
      this.form.controls.fechaVinculacionInvestigadores,
    ];

    const configureControls = (controls: FormControl<string>[], required: boolean): void => {
      for (const control of controls) {
        if (required) {
          control.setValidators([Validators.required]);
        } else {
          control.clearValidators();
          control.reset('', { emitEvent: false });
        }

        control.updateValueAndValidity({ emitEvent: false });
      }
    };

    configureControls(sharedControls, isAspu || isCiup);
    configureControls(aspuControls, isAspu);
    configureControls(ciupControls, isCiup);

    this.isFormValid.set(this.form.valid);
  }

  generate(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.form.markAllAsTouched();
    this.professorDates.markAllAsTouched();

    this.validationMessage.set('');

    if (this.form.invalid) {
      this.validationMessage.set(
        'Completa todos los campos obligatorios.',
      );

      return;
    }

    if (!this.selectedProfessors().length) {
      this.validationMessage.set(
        'Selecciona al menos un docente.',
      );

      return;
    }

    if (!this.validateProfessorResolutionData()) {
      return;
    }

    if (!this.validateSelectedResolution()) {
      return;
    }

    if (!this.validateSignatures()) {
      return;
    }

    if (!this.validateProfessorDates()) {
      return;
    }

    const raw = this.form.getRawValue();
    const selected = this.selectedProfessors();

    const firstProfessor = selected[0];

    const numeroNorma = firstProfessor.resolucion.numeroResolucion!.trim();
    const fechaExpedicion = this.normalizeDate(firstProfessor.resolucion.fechaExpedicion);
    const fechaInicioVigencia = this.normalizeDate(firstProfessor.resolucion.fechaInicio);
    const fechaFinVigencia = this.normalizeDate(firstProfessor.resolucion.fechaFin);
    const idTipoNormaGeneral = Number(raw.idTipoNormaGeneral);
    const idEntidadEmisora = Number(raw.idEntidadEmisora);

    if (
      !Number.isInteger(idTipoNormaGeneral) ||
      !Number.isInteger(idEntidadEmisora)
    ) {
      this.validationMessage.set(
        'Selecciona un tipo de norma y una entidad emisora válidos.',
      );

      return;
    }

    const docentes = selected.map((professor) => {
      const id = professor.idCargaDocente!;

      const dates = this.professorDateForm(id)!;

      return {
        idCargaDocente: id,
        fechaInicio: dates.controls.fechaInicio.value,
        fechaFin: dates.controls.fechaFin.value,
      };
    });

    const firmas = this.signatures.getRawValue().map((signature, index) => ({
      rol: signature.rol,
      nombre: signature.nombre.trim(),
      funcion: signature.funcion ? signature.funcion.trim() : null,
      rutaArchivo: index === 0 ? signature.rutaArchivo : null,
    }));

    const payload: GenerateResolutionDocumentPayload = {
      nombrePlantilla: raw.nombrePlantilla,
      anioVigencia: raw.anioVigencia!,
      idTipoNormaGeneral: Number(raw.idTipoNormaGeneral),
      idEntidadEmisora: Number(raw.idEntidadEmisora),

      fechaRectoral: this.isAspuTemplate() || this.isCiupTemplate()
        ? raw.fechaRectoral : '',

      numeroRectoral: this.isAspuTemplate() || this.isCiupTemplate()
        ? raw.numeroRectoral.trim() : '',

      adicionalRectoral:this.isAspuTemplate() || this.isCiupTemplate()
        ? raw.adicionalRectoral.trim() : '',

      fechaNegociaciones: this.isAspuTemplate()
        ? raw.fechaNegociaciones : '',

      fechaVinculoInvestigadores: this.isCiupTemplate()
        ? raw.fechaVinculoInvestigadores : '',

      numeroVinculoInvestigadores: this.isCiupTemplate()
        ? raw.numeroVinculoInvestigadores.trim() : '',

      fechaVinculacionInvestigadores: this.isCiupTemplate()
        ? raw.fechaVinculacionInvestigadores : '',

      fechaCiarp: raw.fechaCiarp,
      numeroCiarp: raw.numeroCiarp.trim(),

      fechaCdp: raw.fechaCdp,
      numeroCdp: raw.numeroCdp.trim(),

      descripcion: raw.descripcion.trim(),

      numeroNorma,
      fechaExpedicion,
      fechaInicioVigencia,
      fechaFinVigencia,

      firmas,

      docentes,
    };

    this.accept.emit(payload);
  }

  async uploadSignatureFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) {
      return;
    }

    const firstSignature = this.signatures.at(0);

    if (
      !firstSignature ||
      firstSignature.controls.rutaArchivo.value ||
      this.isSubmitting() ||
      this.isSignatureBusy()
    ) {
      input.value = '';
      return;
    }

    if (!['image/png', 'image/jpeg'].includes(archivo.type)) {
      this.validationMessage.set('Solo se permiten imágenes PNG y JPG.');
      input.value = '';
      return;
    }

    if (archivo.size > 1 * 1024 * 1024) {
      this.validationMessage.set('La imagen no puede superar 1 MB.');
      input.value = '';
      return;
    }

    this.validationMessage.set('');
    this.isUploadingSignature.set(true);

    try {
      const response = await firstValueFrom(this.resolutionsService.uploadSignatureFile(archivo));

      firstSignature.controls.rutaArchivo.setValue(response.rutaArchivo);
      firstSignature.controls.rutaArchivo.markAsDirty();
    } catch {
      this.validationMessage.set('No fue posible cargar la imagen de la firma.');
    } finally {
      this.isUploadingSignature.set(false);
      input.value = '';
    }
  }

  async removeSignatureFile(): Promise<void> {
    const firstSignature = this.signatures.at(0);
    const rutaArchivo = firstSignature?.controls.rutaArchivo.value;

    if (
      !rutaArchivo ||
      this.isSubmitting() ||
      this.isSignatureBusy()
    ) {
      return;
    }

    this.validationMessage.set('');
    this.isDeletingSignature.set(true);

    try {
      await firstValueFrom(this.resolutionsService.deleteSignatureFile(rutaArchivo));

      firstSignature.controls.rutaArchivo.setValue(null);
      firstSignature.controls.rutaArchivo.markAsDirty();
    } catch {
      this.validationMessage.set('No fue posible eliminar la imagen de la firma.');
    } finally {
      this.isDeletingSignature.set(false);
    }
  }

  // Si es la primera y tiene imagen, primero elimina físicamente el archivo
  async removeSignature(index: number): Promise<void> {
    if (this.isSubmitting() || this.isSignatureBusy()) {
      return;
    }

    const signature = this.signatures.at(index);
    if (!signature) {
      return;
    }

    const rutaArchivo = signature.controls.rutaArchivo.value;

    if (rutaArchivo) {
      this.isDeletingSignature.set(true);

      try {
        await firstValueFrom(this.resolutionsService.deleteSignatureFile(rutaArchivo));
      } catch {
        this.validationMessage.set('No fue posible eliminar la imagen de la firma.');
        return;
      } finally {
        this.isDeletingSignature.set(false);
      }
    }

    this.signatures.removeAt(index);
    this.areSignaturesValid.set(this.signatures.valid);
  }

  async closeModal(): Promise<void> {
    if (this.isSubmitting() || this.isSignatureBusy()) {
      return;
    }

    const rutaArchivo = this.signatures.at(0)?.controls.rutaArchivo.value;

    if (rutaArchivo) {
      this.isDeletingSignature.set(true);

      try {
        await firstValueFrom(this.resolutionsService.deleteSignatureFile(rutaArchivo));
      } catch {
        this.validationMessage.set('No fue posible eliminar la imagen de la firma. Intenta nuevamente antes de cerrar.');
        return;
      } finally {
        this.isDeletingSignature.set(false);
      }
    }

    this.signatures.clear();
    this.close.emit();
  }

  normalizeDate(
    value: string | null | undefined,
  ): string {
    if (!value) {
      return '';
    }

    return value.substring(0, 10);
  }

  displayDate(value: string): string {
    if (!value) {
      return 'Sin fecha';
    }

    const [year, month, day] = value.split('-');

    if (!year || !month || !day) {
      return value;
    }

    return `${day}/${month}/${year}`;
  }

  trackByProfessor(
    _: number,
    professor: ResolutionProfessorLoadItem,
  ): number | null {
    return professor.idCargaDocente;
  }
}