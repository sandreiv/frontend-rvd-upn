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
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Label } from '../../../../../shared/components/form/label/label';
import { InputField } from '../../../../../shared/components/form/input/input-field';
import { Checkbox } from '../../../../../shared/components/form/input/checkbox';
import { Option, Select } from '../../../../../shared/components/form/select/select';
import { Button } from '../../../../../shared/ui/button/button';

import {
  PROCESS_PROFILE_FLAG,
  parseProfileProcessCodes,
  ProfileCodeOption,
  ProfileFormData,
  ProfileItem,
  ProfileProcessOption,
  serializeProfileProcessCodes,
} from '../../model/profiles.model';

const NON_PROCESS_PROFILE_FLAG = '0';
const ASSIGNED_CODE_BADGE = 'Asignado';

@Component({
  selector: 'app-profiles-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Label,
    InputField,
    Select,
    Checkbox,
    Button,
  ],
  templateUrl: './profiles-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilesForm implements OnChanges {
  profile = input<ProfileItem | null>(null);
  availableCodes = input<ProfileCodeOption[]>([]);
  isLoadingCodes = input(false);
  usedCodesMap = input<Readonly<Record<string, string>>>({});
  availableProcesses = input<ProfileProcessOption[]>([]);
  isLoadingProcesses = input(false);
  isSaving = input(false);

  readonly selectedProcessCodes = signal<string[]>([]);
  readonly selectedCodeValue = signal('');

  @Output() cancel = new EventEmitter<void>();
  @Output() saveProfile = new EventEmitter<ProfileFormData>();

  readonly form = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(150),
      ],
    }),
    descripcion: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(150),
      ],
    }),
    proceso: new FormControl(
      { value: '', disabled: true },
      {
        nonNullable: true,
        validators: [Validators.maxLength(500)],
      },
    ),
    esProceso: new FormControl(false, {
      nonNullable: true,
    }),
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(30)],
    }),
  });

  readonly codeSelectOptions = computed<Option[]>(() => {
    const currentProfileCode = this.profile()?.codigo?.trim().toUpperCase() ?? '';
    const usedMap = this.usedCodesMap();

    return this.availableCodes().map((item) => {
      const normalized = item.codigo.trim().toUpperCase();
      const ownerName = usedMap[normalized];
      const assignedToOther =
        Boolean(ownerName) && normalized !== currentProfileCode;

      return {
        value: item.codigo,
        label: item.codigo,
        description: assignedToOther
          ? `${item.descripcion} (Ya asignado a «${ownerName}»)`
          : item.descripcion,
        badge: assignedToOther ? ASSIGNED_CODE_BADGE : undefined,
        disabled: assignedToOther,
      };
    });
  });

  readonly selectedCodeOption = computed<ProfileCodeOption | null>(() => {
    const code = this.selectedCodeValue().trim().toUpperCase();
    if (!code) {
      return null;
    }
    return (
      this.availableCodes().find(
        (item) => item.codigo.trim().toUpperCase() === code,
      ) ?? null
    );
  });

  readonly legacyCodeWarning = computed<string | null>(() => {
    const currentCode = this.profile()?.codigo?.trim();
    if (!currentCode || this.availableCodes().length === 0) {
      return null;
    }
    const existsInCatalog = this.availableCodes().some(
      (item) => item.codigo.trim().toUpperCase() === currentCode.toUpperCase(),
    );
    if (existsInCatalog || this.selectedCodeOption() !== null) {
      return null;
    }
    return `El código actual («${currentCode}») no pertenece al catálogo vigente. Selecciona el código del perfil correspondiente para actualizarlo.`;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['profile'] || changes['availableCodes']) {
      if (changes['profile']) {
        this.patchForm();
      } else {
        this.syncLegacyCodeSelection();
      }
    }
  }

  private patchForm(): void {
    const item = this.profile();
    const esProceso = item?.esProceso === PROCESS_PROFILE_FLAG;
    const parsedProcesses = esProceso
      ? parseProfileProcessCodes(item?.proceso)
      : [];

    const normalizedCode = this.resolveInitialCatalogCode(item?.codigo);

    this.selectedProcessCodes.set(parsedProcesses);
    this.selectedCodeValue.set(normalizedCode);

    this.form.reset({
      nombre: item?.nombre ?? '',
      descripcion: item?.descripcion ?? '',
      proceso: {
        value: serializeProfileProcessCodes(parsedProcesses),
        disabled: !esProceso,
      },
      esProceso,
      codigo: normalizedCode,
    });

    this.syncProcesoValidators(esProceso);
  }

  private syncLegacyCodeSelection(): void {
    const currentFormCode = this.form.controls.codigo.value.trim();
    if (currentFormCode) {
      return;
    }
    const resolved = this.resolveInitialCatalogCode(this.profile()?.codigo);
    if (resolved) {
      this.selectedCodeValue.set(resolved);
      this.form.controls.codigo.setValue(resolved, { emitEvent: false });
    }
  }

  private resolveInitialCatalogCode(rawCode: string | null | undefined): string {
    const cleaned = rawCode?.trim();
    if (!cleaned) {
      return '';
    }
    const match = this.availableCodes().find(
      (item) => item.codigo.trim().toUpperCase() === cleaned.toUpperCase(),
    );
    return match ? match.codigo : '';
  }

  onCodeChange(value: string): void {
    this.selectedCodeValue.set(value);
    this.form.controls.codigo.setValue(value);
    this.form.controls.codigo.markAsTouched();
  }

  isProcessSelected(codigo: string): boolean {
    return this.selectedProcessCodes().includes(codigo.trim().toUpperCase());
  }

  onToggleProcess(codigo: string, checked: boolean): void {
    const normalized = codigo.trim().toUpperCase();
    this.selectedProcessCodes.update((current) => {
      const next = checked
        ? [...current, normalized]
        : current.filter((item) => item !== normalized);
      const serialized = serializeProfileProcessCodes(next);
      this.form.controls.proceso.setValue(serialized);
      this.form.controls.proceso.markAsTouched();
      return parseProfileProcessCodes(serialized);
    });
  }

  onSubmit(): void {
    if (this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    const payload: ProfileFormData = {
      nombre: this.form.controls.nombre.value.trim(),
      descripcion: this.form.controls.descripcion.value.trim(),
      proceso: this.form.controls.esProceso.value
        ? this.form.controls.proceso.value.trim()
        : '',
      esProceso: this.form.controls.esProceso.value
        ? PROCESS_PROFILE_FLAG
        : NON_PROCESS_PROFILE_FLAG,
      codigo: this.form.controls.codigo.value.trim(),
    };

    this.saveProfile.emit(payload);
  }

  onEsProcesoChange(checked: boolean): void {
    this.form.controls.esProceso.setValue(checked);

    if (checked) {
      this.form.controls.proceso.enable({ emitEvent: false });
      this.form.controls.proceso.setValue(
        serializeProfileProcessCodes(this.selectedProcessCodes()),
        { emitEvent: false },
      );
    } else {
      this.selectedProcessCodes.set([]);
      this.form.controls.proceso.setValue('', { emitEvent: false });
      this.form.controls.proceso.disable({ emitEvent: false });
    }

    this.syncProcesoValidators(checked);
  }

  private syncProcesoValidators(isProcess: boolean): void {
    const validators = isProcess
      ? [Validators.required, Validators.pattern(/\S/), Validators.maxLength(500)]
      : [Validators.maxLength(500)];
    this.form.controls.proceso.setValidators(validators);
    this.form.controls.proceso.updateValueAndValidity({ emitEvent: false });
  }
}
