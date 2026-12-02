import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  input,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Label } from '../../../../../shared/components/form/label/label';
import {
  Option,
  Select,
} from '../../../../../shared/components/form/select/select';
import { Button } from '../../../../../shared/ui/button/button';
import {
  CatalogoOpcion,
  RestriccionActividadFormData,
  RestriccionActividadItem,
} from '../../model/restricciones-actividades.model';

type RestriccionActividadFormGroup =
  FormGroup<{
    idTipoVinculacion: FormControl<string | null>;
    idTipoActividad: FormControl<string | null>;
  }>;

@Component({
  selector: 'app-restricciones-actividades-form',
  imports: [
    ReactiveFormsModule,
    Label,
    Select,
    Button,
  ],
  templateUrl:
    './restricciones-actividades-form.html',
  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class RestriccionesActividadesForm
  implements OnChanges {

  item =
    input<RestriccionActividadItem | null>(
      null,
    );

  isSaving = input(false);

  tiposVinculacion =
    input<CatalogoOpcion[]>([]);

  actividades =
    input<CatalogoOpcion[]>([]);

  @Output()
  cancel =
    new EventEmitter<void>();

  @Output()
  saveItem =
    new EventEmitter<RestriccionActividadFormData>();

  readonly tipoVinculacionOptions =
    computed<Option[]>(() =>
      this.tiposVinculacion().map(
        (opcion) => ({
          value: String(opcion.id),
          label: opcion.nombre,
        }),
      ),
    );

  readonly actividadOptions =
    computed<Option[]>(() =>
      this.actividades().map(
        (opcion) => ({
          value: String(opcion.id),
          label: opcion.nombre,
        }),
      ),
    );

  readonly form:
    RestriccionActividadFormGroup =
      new FormGroup({
        idTipoVinculacion:
          new FormControl<string | null>(
            null,
            {
              validators: [
                Validators.required,
              ],
            },
          ),

        idTipoActividad:
          new FormControl<string | null>(
            null,
            {
              validators: [
                Validators.required,
              ],
            },
          ),
      });

  ngOnChanges(
    changes: SimpleChanges,
  ): void {
    if (changes['item']) {
      this.patchForm();
    }
  }

  onSubmit(): void {
    this.form.markAllAsTouched();

    if (
      this.form.invalid ||
      this.isSaving()
    ) {
      return;
    }

    const raw =
      this.form.getRawValue();

    this.saveItem.emit({
      idTipoVinculacion:
        raw.idTipoVinculacion
          ? Number(raw.idTipoVinculacion)
          : null,

      idTipoActividad:
        raw.idTipoActividad
          ? Number(raw.idTipoActividad)
          : null,
    });
  }

  private patchForm(): void {
    const item = this.item();

    this.form.reset({
      idTipoVinculacion:
        item?.idTipoVinculacion != null
          ? String(item.idTipoVinculacion)
          : null,

      idTipoActividad:
        item?.idTipoActividad != null
          ? String(item.idTipoActividad)
          : null,
    });
  }
}
