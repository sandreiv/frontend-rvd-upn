import { ChangeDetectionStrategy, Component, EventEmitter, input, OnChanges, Output, SimpleChanges } from "@angular/core";
import { CategoryPointsFormData, CategoryPointsItem } from "../../model/category-points.model";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { CatalogOptionItem } from "../../../coordination-administration/model/coordination-administration.model";
import { Label } from "../../../../../shared/components/form/label/label";
import { Checkbox } from "../../../../../shared/components/form/input/checkbox";
import { Button } from "../../../../../shared/ui/button/button";
import { InputField } from "../../../../../shared/components/form/input/input-field";
import { Option, Select } from "../../../../../shared/components/form/select/select";

type CategoryPointsFormGroup = FormGroup<{
  idNivelEducativo: FormControl<string>;
  idCategoriaCatedratico: FormControl<string>;
  puntos: FormControl<number>;
  valorPunto: FormControl<number>;
  estado: FormControl<boolean>;
}>

@Component({
  selector: 'app-category-points-form',
  imports: [ReactiveFormsModule, Label, Checkbox, Button, InputField, Select],
  templateUrl: './category-points-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryPointsForm implements OnChanges {
  
  item = input<CategoryPointsItem|null>(null);
  nivelesEducativos = input<CatalogOptionItem[]>([]);
  categoriasCatedratico = input<CatalogOptionItem[]>([]);
  isSaving = input(false);

  @Output()
  cancel = new EventEmitter<void>();
  @Output()
  saveItem = new EventEmitter<CategoryPointsFormData>();

  readonly form: CategoryPointsFormGroup = new FormGroup({
    idNivelEducativo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    idCategoriaCatedratico: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    puntos: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)]
    }),
    valorPunto: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.min(0)]
    }),
    estado: new FormControl(true, {
      nonNullable: true
    })
  });

  get nivelEducativoOptions(): Option[] {
    return this.toOptions(this.nivelesEducativos());
  }

  get categoriaCatedraticoOptions(): Option[] {
    return this.toOptions(this.categoriasCatedratico());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['item']) {
      this.patchForm();
    }
  }

  onSubmit(): void {
    this.form.markAllAsTouched();

    if (this.form.invalid || this.isSaving()) {
      return;
    }

    const raw = this.form.getRawValue();
    this.saveItem.emit({
      idNivelEducativo: Number(raw.idNivelEducativo),
      idCategoriaCatedratico: Number(raw.idCategoriaCatedratico),
      puntos: raw.puntos,
      valorPunto: raw.valorPunto,
      estado: raw.estado ? '1': '0'
    });
  }


  private patchForm(): void {
    const item = this.item();
    this.form.reset({
      idNivelEducativo: item?.idNivelEducativo != null ? String(item.idNivelEducativo) : '',
      idCategoriaCatedratico: item?.idCategoriaCatedratico != null ? String(item.idCategoriaCatedratico) : '',
      puntos: item?.puntos != null && item.puntos !== '' ? Number(String(item.puntos).replace(',', '.')) : 0,
      valorPunto: item?.valorPunto != null && item.valorPunto !== '' ? Number(String(item.valorPunto).replace(',', '.')) : 0,
      estado: this.isChecked(item?.estado)
    });
  }

  private toOptions(items: CatalogOptionItem[]): Option[] {
    return items.map((item) => ({
      value: String(item.id),
      label: item.label
    }));
  }

  private isChecked(value: string|null|undefined): boolean {
    if (value == null || value === '') {
      return true;
    }

    const normalized = String(value).trim().toUpperCase();

    return normalized === '1' ||
      normalized === 'S' ||
      normalized === 'SI' ||
      normalized === 'TRUE';
  }
}