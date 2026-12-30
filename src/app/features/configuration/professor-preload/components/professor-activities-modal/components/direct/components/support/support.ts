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
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Label } from '../../../../../../../../../shared/components/form/label/label';
import { InputField } from '../../../../../../../../../shared/components/form/input/input-field';
import { Option, Select } from '../../../../../../../../../shared/components/form/select/select';
import { Button } from '../../../../../../../../../shared/ui/button/button';
import { Icon } from '../../../../../../../../../shared/ui/icon/icon';
import { formatSentenceValue } from '../../../../../../../../../shared/utils/normalized-text.util';
import { subjectCodeText } from '../../../../../../../../../shared/utils/subject-code.util';
import { ToastService } from '../../../../../../../../../core/service/toastService';
import { CoordinationService } from '../../../../../../data/coordination.service';
import { forNext } from '../../../../../../../../../core/utils/for-next.function';
import {
  findHoursLimitViolation,
  hoursLimitMessage,
} from '../../../../../../model/hours-limit.model';
import { ActivityTypeNode } from '../../../../../../model/professor-activities.model';
import { ProfessorLoadDetailItem } from '../../../../../../model/professor-load-detail.model';
import {
  DetalleCargaDocenteRequest,
  SaveDetailProfessorPreloadRequest,
} from '../../../../../../model/professor-activity-save.model';
import {
  ProfessorSubjectLoadItem,
  professorSubjectKey,
  supportProgramRows,
  SupportProgramRow,
  SupportSubjectEntry,
} from '../../../../../../model/subject-catalog.model';

@Component({
  selector: 'app-support',
  imports: [ReactiveFormsModule, Label, InputField, Select, Button, Icon],
  templateUrl: './support.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Support {
  private readonly coordinationService = inject(CoordinationService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly activity = input.required<ActivityTypeNode>();
  readonly idCoordinacion = input<number | null>(null);
  readonly idUnidadRegional = input<number | null>(null);
  readonly idCargaDocente = input<number | null>(null);
  readonly savedDetails = input<ProfessorLoadDetailItem[]>([]);
  readonly activityTree = input<ActivityTypeNode[]>([]);
  readonly hoursLimit = input<number | null>(null);
  readonly readOnly = input(false);
  readonly hideAdd = input(false);
  readonly detailSaved = output<void>();

  readonly form = new FormGroup({
    materias: new FormControl<string[]>([], { nonNullable: true }),
  });

  private readonly selectedKeys = signal<string[]>([]);
  private readonly hiddenDetailIds = signal<number[]>([]);
  private readonly hoursByKey = signal<Record<string, number | null>>({});
  readonly rows = signal<SupportProgramRow[]>([]);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);

  private readonly subjectDetailsKey = computed(() =>
    this.savedDetails()
      .filter(detail => detail.detalles.some(item =>
        item.materia?.codigoMateria != null && item.programa?.id != null
      ))
      .map(detail => detail.idDetalleCargaDocente)
      .sort((a, b) => a - b)
      .join(','),
  );

  private readonly subjectsResource = rxResource({
    params: () => {
      const idCargaDocente = this.idCargaDocente();

      if (idCargaDocente == null) {
        return undefined;
      }

      return {
        idCargaDocente,
        savedKey: this.subjectDetailsKey(),
      };
    },
    stream: ({ params }) =>
      this.coordinationService.listProfessorSubjects(params.idCargaDocente),
    defaultValue: [] as ProfessorSubjectLoadItem[],
  });

  readonly registeredSubjectKeys = computed<Set<string>>(() => {
    const activityId = this.activity().id;
    const hidden = new Set(this.hiddenDetailIds());
    const keys = new Set<string>();

    forNext(this.savedDetails(), (detail) => {
      if (
        detail.idDetalleCargaDocente != null &&
        hidden.has(detail.idDetalleCargaDocente)
      ) {
        return;
      }

      forNext(detail.detalles, (item) => {
        if (item.tipoActividad?.id !== activityId) {
          return;
        }

        const code = subjectCodeText(item.materia?.codigoMateria);
        const programId = item.programa?.id;
        if (!code || programId == null) {
          return;
        }

        const groupId = item.grupo?.id;
        keys.add(
          groupId != null
            ? `${code}|${programId}|${groupId}`
            : `${code}|${programId}`,
        );
      });
    });

    return keys;
  });

  readonly subjectOptions = computed<Option[]>(() => this.buildOptions());

  readonly chips = computed(() => {
    const selected = new Set(this.selectedKeys());
    const hours = this.hoursByKey();
    const chips: { key: string; nombre: string; grupo: string; horas: number | null }[] = [];
    const seen = new Set<string>();
    forNext(this.subjectsResource.value(), (item) => {
      const key = professorSubjectKey(item);
      if (!key || !selected.has(key) || seen.has(key)) {
        return;
      }

      seen.add(key);
      const rawGroup = item.grupo?.nombre?.trim() ?? '';
      const grupo = rawGroup
        ? (/^\d+$/.test(rawGroup) ? `Grupo ${rawGroup}` : rawGroup)
        : '';
      chips.push({
        key,
        nombre:
          item.materia?.nombre?.trim() || subjectCodeText(item.materia?.codigoMateria) || '',
        grupo,
        horas: hours[key] ?? null,
      });
    });
    return chips;
  });

  constructor() {
    effect(() => {
      const details = this.savedDetails();
      untracked(() => {
        const hidden = new Set(this.hiddenDetailIds());
        const rows = this.withoutHidden(this.rowsFromDetails(details), hidden);
        this.rows.set(rows);
      });
    });
    this.form.controls.materias.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedKeys.set(value);
        this.hoursByKey.update((current) => {
          const next: Record<string, number | null> = {};
          forNext(value, (key) => {
            next[key] = current[key] ?? null;
          });
          return next;
        });
      });
  }

  sentence(value: string | null | undefined): string {
    return formatSentenceValue(value);
  }

  isSubjectDisabled(): boolean {
    return this.idCargaDocente() == null || this.subjectsResource.isLoading();
  }

  isAddDisabled(): boolean {
    return (
      !this.hasHours() ||
      this.isSaving() ||
      this.isSubjectDisabled() ||
      this.idCoordinacion() == null
    );
  }

  setHours(key: string, value: string | number): void {
    const parsed = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
    const horas = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    this.hoursByKey.update((current) => ({ ...current, [key]: horas }));
  }

  removeChip(key: string): void {
    const next = this.form.controls.materias.value.filter((item) => item !== key);
    this.form.controls.materias.setValue(next);
  }

  readonly hasDeletableRows = computed(
    () =>
      !this.readOnly() &&
      this.rows().some((row) =>
        row.materias.some((materia) => this.canDeleteSubject(materia)),
      ),
  );

  canDeleteSubject(materia: SupportSubjectEntry): boolean {
    if (this.readOnly() || materia.idDetalleCargaDocente == null) {
      return false;
    }

    return !this.isForeignSubject(materia);
  }

  isForeignSubject(materia: SupportSubjectEntry): boolean {
    const currentCoord = this.idCoordinacion();
    return (
      currentCoord != null &&
      materia.idCoordinacion != null &&
      Number(materia.idCoordinacion) !== Number(currentCoord)
    );
  }

  foreignCoordinationLabel(materia: SupportSubjectEntry): string {
    return this.sentence(materia.nombreCoordinacion) || 'Otra coordinación';
  }

  isFirstDetailOccurrence(
    materias: SupportSubjectEntry[],
    index: number,
  ): boolean {
    const currentDetailId = materias[index]?.idDetalleCargaDocente;
    if (currentDetailId == null) {
      return true;
    }

    for (let i = 0; i < index; i++) {
      if (materias[i]?.idDetalleCargaDocente === currentDetailId) {
        return false;
      }
    }

    return true;
  }

  removeSubject(idDetalleCargaDocente: number | null): void {
    if (this.readOnly() || idDetalleCargaDocente == null || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    firstValueFrom(this.coordinationService.deleteDetailProfessorLoad(idDetalleCargaDocente))
      .then(() => {
        this.hiddenDetailIds.update((ids) =>
          ids.includes(idDetalleCargaDocente) ? ids : [...ids, idDetalleCargaDocente],
        );
        this.rows.update((rows) => this.withoutDetail(rows, idDetalleCargaDocente));
        this.detailSaved.emit();
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => this.isDeleting.set(false));
  }

  onAdd(): void {
    if (this.readOnly() || this.hideAdd()) {
      return;
    }

    const items = this.pendingItems();
    if (items.length === 0 || this.isSaving()) {
      return;
    }

    this.saveSupportSubjects(items);
  }

  private pendingItems(): ProfessorSubjectLoadItem[] {
    const selected = new Set(this.selectedKeys());
    const seen = new Set<string>();
    const items: ProfessorSubjectLoadItem[] = [];
    forNext(this.subjectsResource.value(), (item) => {
      const key = professorSubjectKey(item);
      if (!key || !selected.has(key) || seen.has(key)) {
        return;
      }

      seen.add(key);
      items.push(item);
    });
    return items;
  }

  private saveSupportSubjects(items: ProfessorSubjectLoadItem[]): void {
    const request = this.buildSaveRequest(items);
    if (!request || this.blockedByHoursLimit(request.detalles)) {
      return;
    }

    this.isSaving.set(true);
    firstValueFrom(this.coordinationService.saveActivityDistribution(request))
      .then(() => {
        this.commitSaved(items);
        this.detailSaved.emit();
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => this.isSaving.set(false));
  }

  private blockedByHoursLimit(detalles: DetalleCargaDocenteRequest[]): boolean {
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

  private buildSaveRequest(
    items: ProfessorSubjectLoadItem[],
  ): SaveDetailProfessorPreloadRequest | null {
    const idCargaDocente = this.idCargaDocente();
    const idCoordinacion = this.idCoordinacion();
    const hours = this.hoursByKey();
    if (idCargaDocente == null || idCoordinacion == null) {
      return null;
    }

    const detalles: DetalleCargaDocenteRequest[] = [];
    forNext(items, (item) => {
      const codigoMateria = subjectCodeText(item.materia?.codigoMateria) ?? '';
      const idPrograma = item.programa?.id;
      const key = professorSubjectKey(item);
      const horas = key ? hours[key] : null;
      if (!codigoMateria || idPrograma == null || horas == null) {
        return;
      }

      detalles.push({
        idTipoActividad: this.activity().id,
        horas,
        idCoordinacion,
        idUnidadRegional: this.idUnidadRegional() ?? undefined,
        idPrograma,
        idGrupo: item.grupo?.id ?? undefined,
        materia: {
          codigoMateria,
          idCentroCosto: item.programa?.centroCosto?.id ?? null,
        },
        materiaBanco: null,
        extras: '0',
        data: null,
      });
    });
    if (detalles.length !== items.length) {
      return null;
    }

    return { idCargaDocente, detalles };
  }

  private hasHours(): boolean {
    const chips = this.chips();
    if (chips.length === 0) {
      return false;
    }

    return chips.every((chip) => chip.horas != null && chip.horas > 0);
  }

  private commitSaved(items: ProfessorSubjectLoadItem[]): void {
    const keys: string[] = [];
    forNext(items, (item) => {
      const key = professorSubjectKey(item);
      if (key) {
        keys.push(key);
      }
    });
    const hours = this.hoursByKey();
    const added = supportProgramRows(this.subjectsResource.value(), keys, hours);
    this.rows.update((current) => this.mergeRows(current, added));
    this.form.controls.materias.setValue([]);
  }

  private rowsFromDetails(
    details: ProfessorLoadDetailItem[],
  ): SupportProgramRow[] {
    const rows: SupportProgramRow[] = [];
    forNext(details, (detail) => {
      forNext(detail.detalles, (item) => {
        const program = item.programa;
        if (item.tipoActividad?.id !== this.activity().id || program?.id == null) {
          return;
        }

        const code = subjectCodeText(item.materia?.codigoMateria);
        const name = item.materia?.nombre?.trim() || code || '';
        if (!name) {
          return;
        }

        const horas = this.toHours(item.horas);
        const grupo = item.grupo?.nombre?.trim() ?? '';
        this.pushSubject(
          rows,
          program.id,
          program.nombre,
          name,
          grupo,
          horas,
          detail.idDetalleCargaDocente,
          code,
          item.grupo?.id ?? null,
          detail.idCoordinacion ?? null,
          detail.nombreCoordinacion ?? null,
        );
      });
    });
    return rows;
  }

  private pushSubject(
    rows: SupportProgramRow[],
    idPrograma: number,
    programa: string | null | undefined,
    nombre: string,
    grupo: string,
    horas: number | null,
    idDetalleCargaDocente: number | null,
    codigoMateria: string | null,
    idGrupo: number | null,
    idCoordinacion: number | null,
    nombreCoordinacion: string | null,
  ): void {
    const entry: SupportSubjectEntry = {
      nombre,
      grupo,
      horas,
      idDetalleCargaDocente,
      codigoMateria,
      idGrupo,
      idCoordinacion,
      nombreCoordinacion,
    };
    const current = rows.find((row) => row.idPrograma === idPrograma);
    if (!current) {
      rows.push({
        idPrograma,
        programa: programa?.trim() ?? '',
        materias: [entry],
      });
      return;
    }

    const existing =
      idDetalleCargaDocente != null
        ? current.materias.find(
            (materia) => materia.idDetalleCargaDocente === idDetalleCargaDocente,
          )
        : current.materias.find(
            (materia) =>
              materia.idDetalleCargaDocente == null &&
              materia.nombre === nombre &&
              materia.grupo === grupo &&
              materia.idGrupo === idGrupo,
          );
    if (!existing) {
      current.materias.push(entry);
      return;
    }

    if (horas != null) {
      existing.horas = horas;
    }
  }

  private mergeRows(current: SupportProgramRow[], added: SupportProgramRow[]): SupportProgramRow[] {
    const rows = current.map((row) => ({ ...row, materias: [...row.materias] }));
    forNext(added, (row) => {
      const found = rows.find((item) => item.idPrograma === row.idPrograma);
      if (!found) {
        rows.push({ ...row, materias: [...row.materias] });
        return;
      }

      forNext(row.materias, (materia) => {
        const existing = found.materias.find(
          (item) =>
            item.idDetalleCargaDocente == null &&
            item.nombre === materia.nombre &&
            item.grupo === materia.grupo &&
            item.idGrupo === materia.idGrupo,
        );
        if (!existing) {
          found.materias.push(materia);
          return;
        }

        if (materia.horas != null) {
          existing.horas = materia.horas;
        }
      });
    });
    return rows;
  }

  private withoutHidden(rows: SupportProgramRow[], hidden: Set<number>): SupportProgramRow[] {
    return this.dropSubjects(
      rows,
      (_row, materia) =>
        materia.idDetalleCargaDocente != null && hidden.has(materia.idDetalleCargaDocente),
    );
  }

  private withoutDetail(
    rows: SupportProgramRow[],
    idDetalleCargaDocente: number,
  ): SupportProgramRow[] {
    return this.dropSubjects(
      rows,
      (_row, materia) => materia.idDetalleCargaDocente === idDetalleCargaDocente,
    );
  }

  private dropSubjects(
    rows: SupportProgramRow[],
    remove: (row: SupportProgramRow, materia: SupportSubjectEntry) => boolean,
  ): SupportProgramRow[] {
    const visible: SupportProgramRow[] = [];
    forNext(rows, (row) => {
      const materias = row.materias.filter((materia) => !remove(row, materia));
      if (materias.length > 0) {
        visible.push({ ...row, materias });
      }
    });
    return visible;
  }

  private toHours(horas: string | null | undefined): number | null {
    if (horas == null || !horas.trim()) {
      return null;
    }

    const value = Number(horas.trim().replace(',', '.'));
    return Number.isFinite(value) ? value : null;
  }

  private buildOptions(): Option[] {
    const options: Option[] = [];
    const seen = new Set<string>();
    const registered = this.registeredSubjectKeys();
    const subjects = this.subjectsResource.hasValue()
      ? this.subjectsResource.value()
      : [];

    forNext(subjects, (item) => {
      const value = professorSubjectKey(item);
      if (!value || seen.has(value) || registered.has(value)) {
        return;
      }

      seen.add(value);

      const code = subjectCodeText(item.materia?.codigoMateria) ?? '';
      const subject = item.materia?.nombre?.trim() || code;
      const rawGroup = item.grupo?.nombre?.trim() ?? '';
      const groupLabel = rawGroup
        ? (/^\d+$/.test(rawGroup) ? `Grupo ${rawGroup}` : rawGroup)
        : '';
      const program = item.programa?.nombre?.trim() ?? '';
      options.push({
        value,
        label: groupLabel
          ? `${formatSentenceValue(subject)} · ${groupLabel}`
          : formatSentenceValue(subject),
        badge: code || undefined,
        group: program ? formatSentenceValue(program) : undefined,
      });
    });
    return options;
  }
}
