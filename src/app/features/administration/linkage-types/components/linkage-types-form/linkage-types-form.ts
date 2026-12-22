import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  input,
  signal,
} from '@angular/core';

import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { Button } from '../../../../../shared/ui/button/button';

import { Label } from '../../../../../shared/components/form/label/label';

import { InputField } from '../../../../../shared/components/form/input/input-field';

import {
  Select,
  Option,
} from '../../../../../shared/components/form/select/select';

import {
  LinkageTypeItem,
  LinkageTypeFormData,
  LinkageTypeCatalogs,
} from '../../model/linkage-types.model';


@Component({
  selector: 'app-linkage-types-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    Label,
    InputField,
    Select,
  ],
  templateUrl: './linkage-types-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkageTypesForm implements OnChanges {


  // Información recibida desde la página.

  linkageType = input<LinkageTypeItem | null>(null);

  catalogs = input<LinkageTypeCatalogs>({
    classifications: [],
    dedications: [],
    contractTypes: [],
    paymentTypes: [],
    hourTypes: [],
  });

  isSaving = input(false);

  isLoading = input(false);

  errorMessage = input('');


  // Eventos del formulario.

  @Output()
  cancel = new EventEmitter<void>();

  @Output()
  saveItem = new EventEmitter<LinkageTypeFormData>();


  // Mensajes de validación local.

  readonly validationMessage = signal('');


  // Opciones de clasificación docente.

  readonly classificationOptions = computed<Option[]>(
    () => this.catalogs().classifications.map(
      (item) => ({
        value: String(item.id),
        label: item.descripcion,
      }),
    ),
  );


  // Opciones de dedicación docente.

  readonly dedicationOptions = computed<Option[]>(
    () => this.catalogs().dedications.map(
      (item) => ({
        value: String(item.id),
        label: item.descripcion,
      }),
    ),
  );


  // Tipos de contrato obtenidos desde el enum.

  readonly contractTypeOptions = computed<Option[]>(
    () => this.catalogs().contractTypes.map(
      (item) => ({
        value: item.valor,
        label: item.descripcion,
      }),
    ),
  );


  // Formas de pago obtenidas desde el enum.

  readonly paymentTypeOptions = computed<Option[]>(
    () => this.catalogs().paymentTypes.map(
      (item) => ({
        value: item.valor,
        label: item.descripcion,
      }),
    ),
  );


  // Tipos de horas obtenidos desde el enum.

  readonly hourTypeOptions = computed<Option[]>(
    () => this.catalogs().hourTypes.map(
      (item) => ({
        value: item.valor,
        label: item.descripcion,
      }),
    ),
  );


  // Verificar disponibilidad de los catálogos.

  readonly catalogsReady = computed(() => {

    const catalogs = this.catalogs();

    return (
      catalogs.classifications.length > 0 &&
      catalogs.dedications.length > 0 &&
      catalogs.contractTypes.length > 0 &&
      catalogs.paymentTypes.length > 0 &&
      catalogs.hourTypes.length > 0
    );
  });


  // Formulario reactivo.

  readonly form = new FormGroup(

    {
      idClasificacionDocente: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),

      idDedicacionDocente: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),

      tipoContrato: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),

      formaPago: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),

      tipoHoras: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),

      minimo: new FormControl<number | null>(null, {
        validators: [
          Validators.required,
          Validators.min(0),
          this.hoursValidator,
        ],
      }),

      maximo: new FormControl<number | null>(null, {
        validators: [
          Validators.required,
          Validators.min(0),
          this.hoursValidator,
        ],
      }),

      esPlanta: new FormControl(false, {
        nonNullable: true,
      }),

      esMedioTiempo: new FormControl(false, {
        nonNullable: true,
      }),

    },

    {
      validators: [this.hoursRangeValidator],
    },

  );


  // Detectar cambios recibidos desde la página.

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['linkageType']) {

      this.resetForm();
    }

    if (
      changes['isSaving'] ||
      changes['isLoading'] ||
      changes['catalogs'] ||
      changes['linkageType']
    ) {

      this.syncFormAvailability();
    }
  }


  // Precargar o reiniciar el formulario.

  private resetForm(): void {

    this.validationMessage.set('');

    const item = this.linkageType();

    if (item) {

      this.form.reset({

        idClasificacionDocente:
          item.idClasificacionDocente != null
            ? String(item.idClasificacionDocente)
            : '',

        idDedicacionDocente:
          item.idDedicacionDocente != null
            ? String(item.idDedicacionDocente)
            : '',

        tipoContrato:
          this.normalizeEnum(item.tipoContrato),

        formaPago:
          this.normalizeEnum(item.formaPago),

        tipoHoras:
          this.normalizeEnum(item.tipoHoras),

        minimo:
          this.parseHours(item.minimo),

        maximo:
          this.parseHours(item.maximo),

        esPlanta:
          String(item.esPlanta) === '1',

        esMedioTiempo:
          String(item.esMedioTiempo) === '1',

      });

      return;
    }

    this.form.reset({

      idClasificacionDocente: '',

      idDedicacionDocente: '',

      tipoContrato: '',

      formaPago: '',

      tipoHoras: '',

      minimo: null,

      maximo: null,

      esPlanta: false,

      esMedioTiempo: false,

    });
  }


  // Controlar disponibilidad del formulario.

  private syncFormAvailability(): void {

    if (
      this.isSaving() ||
      this.isLoading() ||
      !this.catalogsReady()
    ) {

      this.form.disable({
        emitEvent: false,
      });

      return;
    }

    this.form.enable({
      emitEvent: false,
    });
  }


  // Convertir cantidades existentes a número.

  private parseHours(value: unknown): number | null {

    if (
      value == null ||
      String(value).trim() === ''
    ) {

      return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed)
      ? parsed
      : null;
  }


  // Normalizar valores provenientes de Oracle.

  private normalizeEnum(value: unknown): string {

    return String(value ?? '')
      .trim()
      .toUpperCase();
  }


  // Validar cantidades de horas.

  private hoursValidator(
    control: AbstractControl,
  ): ValidationErrors | null {

    const value = control.value;

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {

      return null;
    }

    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0
    ) {

      return {
        invalidHours: true,
      };
    }

    const normalized = String(value);

    if (
      normalized.length > 30 ||
      !/^[0-9]+(\.[0-9]+)?$/.test(normalized)
    ) {

      return {
        invalidHours: true,
      };
    }

    return null;
  }


  // Validar relación entre mínimo y máximo.

  private hoursRangeValidator(
    control: AbstractControl,
  ): ValidationErrors | null {

    const minimo = control.get('minimo')?.value;

    const maximo = control.get('maximo')?.value;

    if (
      minimo == null ||
      maximo == null ||
      !Number.isFinite(minimo) ||
      !Number.isFinite(maximo)
    ) {

      return null;
    }

    return maximo < minimo
      ? { invalidHoursRange: true }
      : null;
  }


  // Guardar tipo de vinculación.

  onSubmit(): void {

    if (
      this.isSaving() ||
      this.isLoading() ||
      !this.catalogsReady()
    ) {

      return;
    }

    this.validationMessage.set('');

    this.form.markAllAsTouched();

    if (this.form.invalid) {

      return;
    }

    const values = this.form.getRawValue();

    const idClasificacionDocente =
      Number(values.idClasificacionDocente);

    const idDedicacionDocente =
      Number(values.idDedicacionDocente);


    // Validar clasificación docente.

    const validClassification =
      this.catalogs().classifications.some(
        (item) =>
          item.id === idClasificacionDocente,
      );

    if (
      !Number.isSafeInteger(idClasificacionDocente) ||
      idClasificacionDocente <= 0 ||
      !validClassification
    ) {

      this.validationMessage.set(
        'Debe seleccionar una clasificación docente válida.',
      );

      return;
    }


    // Validar dedicación docente.

    const validDedication =
      this.catalogs().dedications.some(
        (item) =>
          item.id === idDedicacionDocente,
      );

    if (
      !Number.isSafeInteger(idDedicacionDocente) ||
      idDedicacionDocente <= 0 ||
      !validDedication
    ) {

      this.validationMessage.set(
        'Debe seleccionar una dedicación docente válida.',
      );

      return;
    }


    // Validar tipo de contrato.

    const validContractType =
      this.catalogs().contractTypes.some(
        (item) =>
          item.valor === values.tipoContrato,
      );

    if (!validContractType) {

      this.validationMessage.set(
        'Debe seleccionar un tipo de contrato válido.',
      );

      return;
    }


    // Validar forma de pago.

    const validPaymentType =
      this.catalogs().paymentTypes.some(
        (item) =>
          item.valor === values.formaPago,
      );

    if (!validPaymentType) {

      this.validationMessage.set(
        'Debe seleccionar una forma de pago válida.',
      );

      return;
    }


    // Validar tipo de horas.

    const validHourType =
      this.catalogs().hourTypes.some(
        (item) =>
          item.valor === values.tipoHoras,
      );

    if (!validHourType) {

      this.validationMessage.set(
        'Debe seleccionar un tipo de horas válido.',
      );

      return;
    }


    // Validar cantidades de horas.

    if (
      values.minimo == null ||
      values.maximo == null
    ) {

      this.validationMessage.set(
        'Debe ingresar las horas mínimas y máximas.',
      );

      return;
    }


    // Construir información para el backend.

    this.saveItem.emit({

      idClasificacionDocente,

      idDedicacionDocente,

      tipoContrato:
        values.tipoContrato,

      formaPago:
        values.formaPago,

      tipoHoras:
        values.tipoHoras,

      minimo:
        String(values.minimo),

      maximo:
        String(values.maximo),

      esPlanta:
        values.esPlanta ? 1 : 0,

      esMedioTiempo:
        values.esMedioTiempo ? 1 : 0,

    });
  }

}