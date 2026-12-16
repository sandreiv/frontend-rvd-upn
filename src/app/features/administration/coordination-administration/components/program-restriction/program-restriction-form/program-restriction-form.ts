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
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Checkbox } from '../../../../../../shared/components/form/input/checkbox';
import { Label } from '../../../../../../shared/components/form/label/label';
import { Option, Select } from '../../../../../../shared/components/form/select/select';
import { Button } from '../../../../../../shared/ui/button/button';
import { Icon } from '../../../../../../shared/ui/icon/icon';
import { formatSentenceValue } from '../../../../../../shared/utils/normalized-text.util';
import {
  CoordinationAssociationItem,
  PersonCoordinationItem,
  ProgramRestrictionFormData,
  ProgramRestrictionItem,
} from '../../../model/coordination-administration.model';

type ProgramRestrictionFormGroup = FormGroup<{
  idProgramaCoordinacion: FormControl<string>;
  idPersonaCoordinacion: FormControl<string>;
  estado: FormControl<boolean>;
}>;

@Component({
  selector: 'app-program-restriction-form',
  imports: [ReactiveFormsModule, Label, Select, Checkbox, Button, Icon],
  templateUrl: './program-restriction-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgramRestrictionForm implements OnChanges {
  restriction = input<ProgramRestrictionItem | null>(null);
  programAssociations = input<CoordinationAssociationItem[]>([]);
  peopleCoordinations = input<PersonCoordinationItem[]>([]);
  existingRestrictions = input<ProgramRestrictionItem[]>([]);
  isSaving = input(false);

  @Output() cancel = new EventEmitter<void>();
  @Output() saveRestriction = new EventEmitter<ProgramRestrictionFormData>();

  readonly submitted = signal(false);
  readonly personSearchTerm = signal('');
  readonly selectedProgramId = signal<number | null>(null);
  readonly selectedEditPersonId = signal<string>('');
  readonly selectedPersonIds = signal<number[]>([]);

  readonly form: ProgramRestrictionFormGroup = new FormGroup({
    idProgramaCoordinacion: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    idPersonaCoordinacion: new FormControl('', {
      nonNullable: true,
    }),
    estado: new FormControl(true, { nonNullable: true }),
  });

  readonly isEditMode = computed(() => this.restriction() != null);

  readonly programOptions = computed<Option[]>(() =>
    this.programAssociations()
      .filter((item) => item.idPrograma != null)
      .map((item) => ({
        value: String(item.id),
        label: this.formatProgramOptionLabel(item),
      })),
  );

  readonly personSelectOptions = computed<Option[]>(() =>
    this.peopleCoordinations().map((item) => ({
      value: String(item.id),
      label: this.formatPersonLabel(item),
    })),
  );

  readonly alreadyAssignedPersonIds = computed<Set<number>>(() => {
    const programId = this.selectedProgramId();
    const editingId = this.restriction()?.id ?? null;
    const assigned = new Set<number>();

    if (programId == null) {
      return assigned;
    }

    for (const item of this.existingRestrictions()) {
      if (item.id === editingId) {
        continue;
      }
      if (Number(item.idProgramaCoordinacion) === programId) {
        assigned.add(Number(item.idPersonaCoordinacion));
      }
    }

    return assigned;
  });

  readonly filteredPeopleList = computed(() => {
    const term = this.normalize(this.personSearchTerm());
    const people = this.peopleCoordinations();

    if (!term) {
      return people;
    }

    return people.filter((item) => {
      const name = this.normalize(item.persona ?? '');
      const doc = this.normalize(item.documentoIdentidad ?? '');
      return name.includes(term) || doc.includes(term);
    });
  });

  readonly selectablePeopleCount = computed(() => {
    const assigned = this.alreadyAssignedPersonIds();
    return this.peopleCoordinations().filter((p) => !assigned.has(Number(p.id))).length;
  });

  readonly canSubmit = computed(() => {
    if (this.isSaving()) {
      return false;
    }
    if (this.selectedProgramId() == null) {
      return false;
    }
    if (this.isEditMode()) {
      return this.selectedEditPersonId().trim().length > 0;
    }
    return this.selectedPersonIds().length > 0;
  });

  constructor() {
    this.form.controls.idProgramaCoordinacion.valueChanges.subscribe((value) => {
      const parsed = value ? Number(value) : null;
      const nextId = parsed != null && Number.isFinite(parsed) ? parsed : null;
      this.selectedProgramId.set(nextId);

      if (!this.isEditMode()) {
        const assigned = this.alreadyAssignedPersonIds();
        this.selectedPersonIds.update((ids) => ids.filter((id) => !assigned.has(id)));
      }
    });

    this.form.controls.idPersonaCoordinacion.valueChanges.subscribe((value) => {
      this.selectedEditPersonId.set(value ?? '');
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['restriction'] ||
      changes['programAssociations'] ||
      changes['peopleCoordinations']
    ) {
      this.patchForm();
    }
  }

  onSearchPeopleInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.personSearchTerm.set(target?.value ?? '');
  }

  isPersonAlreadyAssigned(personCoordinationId: number): boolean {
    return this.alreadyAssignedPersonIds().has(Number(personCoordinationId));
  }

  isPersonSelected(personCoordinationId: number): boolean {
    return this.selectedPersonIds().includes(Number(personCoordinationId));
  }

  togglePersonSelection(personCoordinationId: number, checked: boolean): void {
    if (this.isPersonAlreadyAssigned(personCoordinationId)) {
      return;
    }

    const id = Number(personCoordinationId);
    this.selectedPersonIds.update((current) => {
      if (checked) {
        return current.includes(id) ? current : [...current, id];
      }
      return current.filter((item) => item !== id);
    });
  }

  selectAllAvailablePeople(): void {
    const assigned = this.alreadyAssignedPersonIds();
    const availableIds = this.filteredPeopleList()
      .map((item) => Number(item.id))
      .filter((id) => !assigned.has(id));

    this.selectedPersonIds.update((current) => {
      const merged = new Set([...current, ...availableIds]);
      return [...merged];
    });
  }

  clearSelectedPeople(): void {
    this.selectedPersonIds.set([]);
  }

  personDisplayName(person: PersonCoordinationItem): string {
    return formatSentenceValue(person.persona) || `Persona ${person.idPersonaGeneral}`;
  }

  isPersonActive(person: PersonCoordinationItem): boolean {
    return this.isActive(person.estado);
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();

    const raw = this.form.getRawValue();
    const idProgramaCoordinacion = Number(raw.idProgramaCoordinacion);

    if (!raw.idProgramaCoordinacion || !Number.isFinite(idProgramaCoordinacion)) {
      return;
    }

    const estado: '1' | '0' = raw.estado ? '1' : '0';

    if (this.isEditMode()) {
      const idPersonaCoordinacion = Number(raw.idPersonaCoordinacion);
      if (!raw.idPersonaCoordinacion || !Number.isFinite(idPersonaCoordinacion)) {
        return;
      }

      this.saveRestriction.emit({
        idProgramaCoordinacion,
        idPersonaCoordinacion,
        estado,
      });
      return;
    }

    const idsPersonasCoordinacion = this.selectedPersonIds();
    if (!idsPersonasCoordinacion.length) {
      return;
    }

    this.saveRestriction.emit({
      idProgramaCoordinacion,
      idsPersonasCoordinacion,
      estado,
    });
  }

  private patchForm(): void {
    this.submitted.set(false);
    this.personSearchTerm.set('');

    const item = this.restriction();
    const programId = item?.idProgramaCoordinacion ?? null;
    const personId = item?.idPersonaCoordinacion ?? null;

    this.form.reset(
      {
        idProgramaCoordinacion: programId != null ? String(programId) : '',
        idPersonaCoordinacion: personId != null ? String(personId) : '',
        estado: this.isActive(item?.estado),
      },
      { emitEvent: false },
    );

    if (item != null) {
      this.form.controls.idPersonaCoordinacion.setValidators([Validators.required]);
    } else {
      this.form.controls.idPersonaCoordinacion.clearValidators();
    }
    this.form.controls.idPersonaCoordinacion.updateValueAndValidity({ emitEvent: false });

    this.selectedProgramId.set(programId);
    this.selectedEditPersonId.set(personId != null ? String(personId) : '');
    this.selectedPersonIds.set([]);
  }

  private formatProgramOptionLabel(item: CoordinationAssociationItem): string {
    const name = formatSentenceValue(item.programa) || `Programa ${item.idPrograma}`;
    const code = item.codigoPrograma?.trim();
    const base = code ? `${code} - ${name}` : name;
    return this.isActive(item.estado) ? base : `${base} (Inactivo)`;
  }

  private formatPersonLabel(item: PersonCoordinationItem): string {
    const name = formatSentenceValue(item.persona) || `Persona ${item.idPersonaGeneral}`;
    const doc = item.documentoIdentidad ? `${item.documentoIdentidad} - ` : '';
    return `${doc}${name}`;
  }

  private normalize(value: string): string {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private isActive(value: string | undefined | null): boolean {
    if (value == null || value === '') {
      return true;
    }

    const normalized = String(value).trim().toUpperCase();
    return normalized === '1' || normalized === 'ACTIVO' || normalized === 'A';
  }
}
