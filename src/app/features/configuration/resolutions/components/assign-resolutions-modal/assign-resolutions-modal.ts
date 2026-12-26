
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
  inject
} from '@angular/core';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { Modal } from '../../../../../shared/ui/modal/modal';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Checkbox } from '../../../../../shared/components/form/input/checkbox';
import { Button } from '../../../../../shared/ui/button/button';
import { Label } from '../../../../../shared/components/form/label/label';
import { InputField } from '../../../../../shared/components/form/input/input-field';

import {
  AssignResolutionPayload,
  ResolutionLinkageTypeWithProfessorsItem,
  ResolutionProfessorLoadItem,
} from '../../model/resolutions.model';
import { professorLoadDisplayName } from '../../../professor-preload/model/professor-load.model';
import { DateRangePicker } from '../../../../../shared/components/form/date-range-picker/date-range-picker';
import { DatePicker } from '../../../../../shared/components/form/date-picker/date-picker';

@Component({
  selector: 'app-assign-resolutions-modal',
  imports: [
    ReactiveFormsModule,
    Modal,
    Icon,
    Label,
    InputField,
    Checkbox,
    Button,
    DateRangePicker,
    DatePicker
],
  templateUrl: './assign-resolutions-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignResolutionsModal {
  private readonly fb = inject(FormBuilder);

  readonly isOpen = input(false);
  readonly professors = input<ResolutionProfessorLoadItem[]>([]);
  readonly linkageTypes = input<ResolutionLinkageTypeWithProfessorsItem[]>([]);

  readonly close = output<void>();
  readonly accept = output<AssignResolutionPayload>();

  readonly applyToAll = signal(true);
  readonly isSubmitting = signal(false);

  readonly form = this.fb.nonNullable.group({
    fechaExpedicion: ['', Validators.required],
    fechaInicio: ['', Validators.required],
    fechaFin: ['', Validators.required],
    numeroGeneral: [
      '',
      [
        Validators.required,
        Validators.pattern(/^\d+$/),
      ],
    ],
  });

  readonly individualNumbers = new FormArray<FormControl<string>>([]);

  professorDisplayName = professorLoadDisplayName;

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.initializeForm();
      }
    });
  }

  readonly professorRows = () =>
    this.professors().map((professor) => {
      const linkageType = this.linkageTypes().find(
        (item) =>
          item.idTipoVinculacionConvocatoria ===
          professor.idTipoVinculacionConvocatoria,
      );

      return {
        professor,
        dedicacion:
          linkageType?.dedicacionDocente?.descripcion || 'No asignada',
        clasificacion:
          linkageType?.clasificacionDocente?.descripcion || 'No asignada',
      };
    });

  private initializeForm(): void {
    this.applyToAll.set(true);
    this.isSubmitting.set(false);

    this.form.reset({
      fechaExpedicion: '',
      fechaInicio: '',
      fechaFin: '',
      numeroGeneral: '',
    });

    this.form.controls.numeroGeneral.enable();
    this.form.controls.numeroGeneral.setValidators([
      Validators.required,
      Validators.pattern(/^\d+$/),
    ]);

    this.individualNumbers.clear();

    this.professors().forEach(() => {
      const control = new FormControl(
        { value: '', disabled: true },
        {
          nonNullable: true,
          validators: [
            Validators.required,
            Validators.pattern(/^\d+$/),
          ],
        },
      );

      this.individualNumbers.push(control);
    });

    this.individualNumbers.updateValueAndValidity();
  }

  onApplyToAllChange(checked: boolean): void {
    this.applyToAll.set(checked);

    if (checked) {
      this.form.controls.numeroGeneral.enable();
      this.form.controls.numeroGeneral.setValidators([
        Validators.required,
        Validators.pattern(/^\d+$/),
      ]);

      this.individualNumbers.controls.forEach((control) => {
        control.disable();
      });
    } else {
      this.form.controls.numeroGeneral.disable();
      this.form.controls.numeroGeneral.clearValidators();

      this.individualNumbers.controls.forEach((control) => {
        control.enable();
      });
    }

    this.form.controls.numeroGeneral.updateValueAndValidity();
  }

  get isValid(): boolean {
    const datesValid =
      this.form.controls.fechaExpedicion.valid &&
      this.form.controls.fechaInicio.valid &&
      this.form.controls.fechaFin.valid;

    if (!datesValid) {
      return false;
    }

    if (this.applyToAll()) {
      return this.form.controls.numeroGeneral.valid;
    }

    return (
      this.individualNumbers.length === this.professors().length &&
      this.individualNumbers.controls.every((control) => control.valid)
    );
  }

  onSubmit(): void {
    if (!this.isValid || this.isSubmitting()) {
      return;
    }

    const numeroGeneral = this.form.controls.numeroGeneral.value.trim();

    const docentes = this.professors().map((professor, index) => ({
      idCargaDocente: professor.idCargaDocente!,
      numeroResolucion: this.applyToAll()
        ? numeroGeneral
        : this.individualNumbers.at(index).value.trim(),
    }));

    const payload: AssignResolutionPayload = {
      fechaExpedicion: this.form.controls.fechaExpedicion.value,
      fechaInicio: this.form.controls.fechaInicio.value,
      fechaFin: this.form.controls.fechaFin.value,
      docentes,
    };

    this.accept.emit(payload);
  }

  onClose(): void {
    this.close.emit();
  }
}