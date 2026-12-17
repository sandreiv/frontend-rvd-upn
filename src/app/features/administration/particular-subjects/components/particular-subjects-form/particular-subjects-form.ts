import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  computed,
  inject,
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

import {
  Subject,
  Subscription,
  catchError,
  map,
  of,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import { Button } from '../../../../../shared/ui/button/button';

import { Label } from '../../../../../shared/components/form/label/label';

import { InputField } from '../../../../../shared/components/form/input/input-field';

import {
  Select,
  Option,
} from '../../../../../shared/components/form/select/select';

import {
  TypeaheadSelect,
  TypeaheadOption,
} from '../../../../../shared/components/form/typeahead-select/typeahead-select';

import { subjectCodeText } from '../../../../../shared/utils/subject-code.util';

import { ParticularSubjectsService } from '../../data/particular-subjects.service';

import {
  ParticularSubjectItem,
  ParticularSubjectFormData,
  ParticularSubjectTypeItem,
  ParticularSubjectProgramItem,
  AcademicSubjectItem,
} from '../../model/particular-subjects.model';


@Component({
  selector: 'app-particular-subjects-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    Label,
    InputField,
    Select,
    TypeaheadSelect,
  ],
  templateUrl: './particular-subjects-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticularSubjectsForm
  implements OnInit, OnChanges, OnDestroy {

  private readonly service =
    inject(ParticularSubjectsService);


  // Información recibida desde la página.

  subject = input<ParticularSubjectItem | null>(null);

  types = input<ParticularSubjectTypeItem[]>([]);

  isSaving = input(false);

  isLoading = input(false);

  errorMessage = input('');


  // Eventos del formulario.

  @Output()
  cancel = new EventEmitter<void>();

  @Output()
  saveSubject =
    new EventEmitter<ParticularSubjectFormData>();


  // Selecciones académicas.

  readonly selectedProgram =
    signal<ParticularSubjectProgramItem | null>(null);

  readonly selectedSubject =
    signal<AcademicSubjectItem | null>(null);


  // Resultados de búsqueda.

  readonly programResults =
    signal<ParticularSubjectProgramItem[]>([]);

  readonly subjectResults =
    signal<AcademicSubjectItem[]>([]);


  // Estados de búsqueda.

  readonly isSearchingPrograms = signal(false);

  readonly isSearchingSubjects = signal(false);

  readonly programSearchError = signal('');

  readonly subjectSearchError = signal('');


  // Control de búsquedas.

  private readonly programSearchTerms =
    new Subject<string>();

  private readonly subjectSearchTerms =
    new Subject<{
      idPrograma: number | null;
      term: string;
    }>();

  private readonly subscriptions =
    new Subscription();


  // Formulario reactivo.

  readonly form = new FormGroup({

    idPrograma: new FormControl('', {
      nonNullable: true,
    }),

    codigoMateria: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(30),
      ],
    }),

    tipoMateria: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),

    docentesXgrupo: new FormControl<number | null>(
      null,
      {
        validators: [
          this.positiveIntegerValidator,
        ],
      },
    ),

  });


  // Opciones de tipos de materia provenientes de Java.

  readonly typeOptions = computed<Option[]>(() =>

    this.types().map((type) => ({

      value: type.codigo,

      label: type.descripcion,

    })),

  );


  // Mantener el programa seleccionado entre las opciones.
  // Esto permite mostrar correctamente su nombre al editar.

  readonly programOptions = computed(() => {

    const options =
      new Map<number, ParticularSubjectProgramItem>();

    const selected = this.selectedProgram();

    if (selected) {

      options.set(selected.id, selected);
    }

    for (const program of this.programResults()) {

      options.set(program.id, program);
    }

    return Array.from(options.values());

  });


  // Mantener la materia seleccionada entre las opciones.

  readonly subjectOptions = computed(() => {

    const options =
      new Map<string, AcademicSubjectItem>();

    const selected = this.selectedSubject();

    if (selected) {

      this.rememberSubject(options, selected);
    }

    for (const subject of this.subjectResults()) {

      this.rememberSubject(options, subject);
    }

    return Array.from(options.values());

  });


  // Adaptador de programas académicos.

  readonly programOptionAdapter = (
    item: unknown,
  ): TypeaheadOption => {

    const program =
      item as ParticularSubjectProgramItem;

    return {

      value: String(program.id),

      label: program.nombre,

      secondaryLabel:
        program.codigo || undefined,

      data: program,

    };
  };


  // Adaptador de materias académicas.

  readonly subjectOptionAdapter = (
    item: unknown,
  ): TypeaheadOption => {

    const subject =
      item as AcademicSubjectItem;

    const code =
      subjectCodeText(subject.codigoMateria) ?? '';

    return {

      value: code,

      label: subject.nombre,

      secondaryLabel: code || undefined,

      data: code
        ? { ...subject, codigoMateria: code }
        : subject,

    };
  };


  // Inicializar búsquedas.

  ngOnInit(): void {

    this.initializeProgramSearch();

    this.initializeSubjectSearch();
  }


  // Precargar información al editar.

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['subject']) {

      this.resetForm();
    }

    if (
      changes['isSaving'] ||
      changes['isLoading']
    ) {

      this.syncFormAvailability();
    }
  }


  // Cancelar suscripciones al cerrar el formulario.

  ngOnDestroy(): void {

    this.subscriptions.unsubscribe();

    this.programSearchTerms.complete();

    this.subjectSearchTerms.complete();
  }


  // Inicializar buscador de programas.

  private initializeProgramSearch(): void {

    this.subscriptions.add(

      this.programSearchTerms.pipe(

        map((term) => term.trim()),

        tap((term) => {

          this.programResults.set([]);

          this.programSearchError.set('');

          this.isSearchingPrograms.set(
            this.isValidSearchTerm(term),
          );

        }),

        switchMap((term) => {

          if (!this.isValidSearchTerm(term)) {

            return of({
              items: [] as ParticularSubjectProgramItem[],
              error: '',
            });
          }

          return timer(400).pipe(

            switchMap(() =>
              this.service.searchPrograms(term),
            ),

            map((items) => ({

              items: items ?? [],

              error: '',

            })),

            catchError((error) => {

              console.error(error);

              return of({

                items: [] as ParticularSubjectProgramItem[],

                error:
                  'No fue posible consultar los programas académicos.',

              });

            }),

          );
        }),

      ).subscribe((result) => {

        this.programResults.set(result.items);

        this.programSearchError.set(result.error);

        this.isSearchingPrograms.set(false);

      }),

    );
  }


  // Inicializar buscador de materias.

  private initializeSubjectSearch(): void {

    this.subscriptions.add(

      this.subjectSearchTerms.pipe(

        map((request) => ({
          idPrograma: request.idPrograma,
          term: request.term.trim(),
        })),

        tap((request) => {

          this.subjectResults.set([]);

          this.subjectSearchError.set('');

          this.isSearchingSubjects.set(
            this.isValidSearchTerm(request.term),
          );

        }),

        switchMap((request) => {

          if (!this.isValidSearchTerm(request.term)) {

            return of({
              items: [] as AcademicSubjectItem[],
              error: '',
            });
          }

          return timer(400).pipe(

            switchMap(() =>

              this.service.searchSubjects(
                request.idPrograma,
                request.term,
              ),

            ),

            map((items) => ({
              items: items ?? [],
              error: '',
            })),

            catchError((error) => {

              console.error(error);

              return of({

                items: [] as AcademicSubjectItem[],

                error:
                  'No fue posible consultar las materias académicas.',

              });

            }),

          );
        }),

      ).subscribe((result) => {

        this.subjectResults.set(result.items);

        this.subjectSearchError.set(result.error);

        this.isSearchingSubjects.set(false);

      }),

    );
  }


  // Buscar programas académicos.

  onSearchProgram(term: string): void {

    if (
      this.isSaving() ||
      this.isLoading()
    ) {

      return;
    }

    this.selectedProgram.set(null);

    this.form.controls.idPrograma.setValue(
      '',
      { emitEvent: false },
    );

    this.programSearchTerms.next(term);
  }


  // Seleccionar programa académico.

  onProgramSelected(item: unknown): void {

    if (
      this.isSaving() ||
      this.isLoading()
    ) {

      return;
    }

    const program =
      item as ParticularSubjectProgramItem;

    if (
      !program ||
      !this.isValidId(program.id)
    ) {

      return;
    }

    this.selectedProgram.set(program);

    this.programSearchTerms.next('');

    this.form.controls.idPrograma.setValue(
      String(program.id),
    );
  }


  // Buscar materias del programa seleccionado.

  onSearchSubject(term: string): void {

    if (
      this.isSaving() ||
      this.isLoading()
    ) {

      return;
    }

    this.selectedSubject.set(null);

    this.form.controls.codigoMateria.setValue(
      '',
      { emitEvent: false },
    );

    this.subjectSearchTerms.next({

      idPrograma: null,

      term,

    });
  }


  // Seleccionar materia académica.

  onSubjectSelected(item: unknown): void {

    if (
      this.isSaving() ||
      this.isLoading()
    ) {

      return;
    }

    const subject = item as AcademicSubjectItem;

    const code = subjectCodeText(subject?.codigoMateria);

    if (!subject || !code) {

      return;
    }

    this.selectedSubject.set({
      ...subject,
      codigoMateria: code,
    });

    this.subjectSearchTerms.next({

      idPrograma: null,

      term: '',

    });

    this.form.controls.codigoMateria.setValue(code);
  }

  // Precargar o reiniciar formulario.

  private resetForm(): void {

    const subject = this.subject();

    this.programSearchTerms.next('');

    this.subjectSearchTerms.next({

      idPrograma: null,

      term: '',

    });

    this.programResults.set([]);

    this.subjectResults.set([]);

    this.programSearchError.set('');

    this.subjectSearchError.set('');

    this.isSearchingPrograms.set(false);

    this.isSearchingSubjects.set(false);


    if (subject) {

      this.selectedProgram.set(

        subject.idPrograma !== null &&
        this.isValidId(subject.idPrograma)

          ? {
              id: subject.idPrograma,
              codigo: null,
              nombre:
                subject.nombrePrograma ||
                String(subject.idPrograma),
            }

          : null,

      );

      const code = subjectCodeText(subject.codigoMateria);

      this.selectedSubject.set(

        code

          ? {
              codigoMateria: code,
              nombre: subject.nombreMateria || code,
            }

          : null,

      );

      this.form.reset({

        idPrograma:
          this.selectedProgram()
            ? String(subject.idPrograma)
            : '',

        codigoMateria:
          this.selectedSubject()?.codigoMateria ?? '',

        tipoMateria:
          subject.tipoMateria ?? '',

        docentesXgrupo:
          subject.docentesXgrupo ?? null,

      });

    } else {

      this.selectedProgram.set(null);

      this.selectedSubject.set(null);

      this.form.reset({

        idPrograma: '',

        codigoMateria: '',

        tipoMateria: '',

        docentesXgrupo: null,

      });
    }

    this.syncFormAvailability();
  }


  // Controlar disponibilidad de los campos.

  private syncFormAvailability(): void {

    const disabled =
      this.isSaving() ||
      this.isLoading();

    if (disabled) {

      this.form.disable({
        emitEvent: false,
      });

      return;
    }

    this.form.enable({
      emitEvent: false,
    });
  }


  // Validar números enteros positivos.

  private positiveIntegerValidator(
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

    return Number.isSafeInteger(value) &&
      value > 0

      ? null

      : { positiveInteger: true };
  }


  // Conserva el código como texto para poder mostrarlo al editar.

  private rememberSubject(
    options: Map<string, AcademicSubjectItem>,
    subject: AcademicSubjectItem,
  ): void {

    const code = subjectCodeText(subject.codigoMateria);

    if (!code) {

      return;
    }

    options.set(code, {
      ...subject,
      codigoMateria: code,
    });
  }


  // Validar identificadores académicos.

  private isValidId(value: unknown): boolean {

    return (
      typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value > 0
    );
  }


  // Validar criterio de búsqueda.

  private isValidSearchTerm(term: string): boolean {

    return (
      term.length >= 2 &&
      term.length <= 150
    );
  }


  // Guardar materia particular.

  onSubmit(): void {

    if (
      this.isSaving() ||
      this.isLoading()
    ) {

      return;
    }

    this.form.markAllAsTouched();

    const program = this.selectedProgram();

    const subject = this.selectedSubject();

    const code = subjectCodeText(subject?.codigoMateria);

    if (
      this.form.invalid ||
      !subject ||
      !code
    ) {

      return;
    }

    const values = this.form.getRawValue();

    // Confirmar que el tipo exista en el catálogo.

    const validType = this.types().some(

      (type) =>
        type.codigo === values.tipoMateria,

    );

    if (!validType) {

      return;
    }

    this.saveSubject.emit({

      idPrograma: program?.id ?? null,

      codigoMateria: code,

      tipoMateria: values.tipoMateria,

      docentesXgrupo: values.docentesXgrupo,

    });
  }

}