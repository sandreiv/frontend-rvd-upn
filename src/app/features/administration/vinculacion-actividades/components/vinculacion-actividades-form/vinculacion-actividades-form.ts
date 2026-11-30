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
import { InputField } from '../../../../../shared/components/form/input/input-field';
import { Label } from '../../../../../shared/components/form/label/label';
import {
  Option,
  Select,
} from '../../../../../shared/components/form/select/select';
import { TreeSelect } from '../../../../../shared/components/form/tree-select/tree-select';
import { Button } from '../../../../../shared/ui/button/button';
import {
  CatalogoArbolOpcion,
  CatalogoOpcion,
  ESTADO_OPTIONS,
  VinculacionActividadFormData,
  VinculacionActividadItem,
} from '../../model/vinculacion-actividades.model';

type VinculacionActividadFormGroup =
  FormGroup<{
    idTipoVinculacion: FormControl<string | null>;
    idTipoActividad: FormControl<string | null>;
    estado: FormControl<string | null>;
    minimoHoras: FormControl<string | null>;
    maximoHoras: FormControl<string | null>;
  }>;

const HORAS_PATTERN = /^\d{1,3}([.,]\d{1,2})?$/;

@Component({
  selector: 'app-vinculacion-actividades-form',
  imports: [
    ReactiveFormsModule,
    Label,
    InputField,
    Select,
    TreeSelect,
    Button,
  ],
  templateUrl:
    './vinculacion-actividades-form.html',
  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class VinculacionActividadesForm
  implements OnChanges {

  item =
    input<VinculacionActividadItem | null>(
      null,
    );

  isSaving = input(false);

  tiposVinculacion =
    input<CatalogoOpcion[]>([]);

  tiposActividad =
    input<CatalogoArbolOpcion[]>([]);

  @Output()
  cancel =
    new EventEmitter<void>();

  @Output()
  saveItem =
    new EventEmitter<VinculacionActividadFormData>();

  readonly estadoOptions =
    ESTADO_OPTIONS;

  readonly tipoVinculacionOptions =
    computed<Option[]>(() =>
      this.tiposVinculacion().map(
        (opcion) => ({
          value: String(opcion.id),
          label: opcion.nombre,
        }),
      ),
    );

  /**
   * Nodos del árbol de actividades listos para `app-tree-select`.
   *
   * Se replica el criterio del formulario de tipos de actividad: el nodo
   * conserva su nivel mediante `idPadre` y sólo los nodos activos son
   * seleccionables; los inactivos se muestran como contexto y se etiquetan
   * para que el usuario entienda por qué no puede elegirlos.
   */
  readonly actividadTreeItems =
    computed(() =>
      this.tiposActividad().map(
        (opcion) => {
          const esSeleccionable =
            opcion.esSeleccionable !== false;

          return {
            id: String(opcion.id),
            idPadre:
              opcion.idPadre != null
                ? String(opcion.idPadre)
                : null,
            nombre: esSeleccionable
              ? opcion.nombre
              : `${opcion.nombre} (inactivo)`,
            esSeleccionable,
          };
        },
      ),
    );

  readonly form:
    VinculacionActividadFormGroup =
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

        estado:
          new FormControl<string | null>(
            '1',
            {
              validators: [
                Validators.required,
              ],
            },
          ),

        minimoHoras:
          new FormControl<string | null>(
            null,
            {
              validators: [
                Validators.pattern(
                  HORAS_PATTERN,
                ),
                Validators.maxLength(30),
              ],
            },
          ),

        maximoHoras:
          new FormControl<string | null>(
            null,
            {
              validators: [
                Validators.pattern(
                  HORAS_PATTERN,
                ),
                Validators.maxLength(30),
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

      estado:
        raw.estado === '0'
          ? '0'
          : '1',

      minimoHoras:
        raw.minimoHoras?.trim() || null,

      maximoHoras:
        raw.maximoHoras?.trim() || null,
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
          : '',

      estado:
        item?.estado === '0'
          ? '0'
          : '1',

      minimoHoras:
        item?.minimoHoras ?? null,

      maximoHoras:
        item?.maximoHoras ?? null,
    });
  }
}
