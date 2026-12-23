import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { debounceTime, distinctUntilChanged, firstValueFrom, Subject } from 'rxjs';

import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { BreadcrumbTitle } from '../../../../../core/service/breadcrumb-title';

import { ParticularSubjectsService } from '../../data/particular-subjects.service';

import {
  ParticularSubjectItem,
  ParticularSubjectFormData,
  ParticularSubjectTypeItem,
} from '../../model/particular-subjects.model';

import { ParticularSubjectsTable } from '../../components/particular-subjects-table/particular-subjects-table';
import { ParticularSubjectsForm } from '../../components/particular-subjects-form/particular-subjects-form';
import { DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent } from '../../../../../shared/ui/data-table/table.types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-particular-subjects',
  standalone: true,
  imports: [
    SectionFrame,
    NewModal,
    ParticularSubjectsTable,
    ParticularSubjectsForm,
  ],
  templateUrl: './particular-subjects.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticularSubjects implements OnInit, OnDestroy {

  private readonly service = inject(ParticularSubjectsService);

  private readonly breadcrumbTitle = inject(BreadcrumbTitle);

  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject = new Subject<string>();
  readonly searchTerm = signal('');

  // Información de la tabla.

  readonly items = signal<ParticularSubjectItem[]>([]);

  readonly selectedIds = signal<string[]>([]);

  readonly selectedItem = signal<ParticularSubjectItem | null>(null);

  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sortBy = signal<string>('');
  readonly sortDirection = signal<DataTableSortDirection>('asc');

  // Información del formulario.

  readonly subjectTypes = signal<ParticularSubjectTypeItem[]>([]);

  readonly isLoadingForm = signal(false);

  readonly formError = signal('');

  private formRequestId = 0;

  // Estados de la interfaz.

  readonly showForm = signal(false);

  readonly showDeleteModal = signal(false);

  readonly isLoading = signal(false);

  readonly isSaving = signal(false);

  readonly isDeleting = signal(false);

  readonly errorMessage = signal<string | null>(null);

  // Registros pendientes de eliminación.

  readonly idsToDelete = signal<number[]>([]);

  // Configuración del modal de eliminación.

  readonly deleteModalTitle = computed(() =>
    this.idsToDelete().length > 1
      ? 'Eliminar materias particulares'
      : 'Eliminar materia particular',
  );

  readonly deleteModalMessage = computed(() => {

    const count = this.idsToDelete().length;

    if (count > 1) {
      return `¿Seguro que deseas eliminar las ${count} materias particulares seleccionadas?`;
    }

    const nombre =
      this.selectedItem()?.nombreMateria ??
      this.selectedItem()?.codigoMateria ??
      '';

    return `¿Seguro que deseas eliminar la materia particular ${nombre}?`;
  });

  readonly deleteModalButtonText = computed(() =>
    this.isDeleting()
      ? 'Eliminando...'
      : 'Sí, eliminar',
  );

  /**
   * Inicialización de la página.
   */
  async ngOnInit(): Promise<void> {

    this.breadcrumbTitle.setPageTitle(
      'Materias particulares',
    );

    this.searchSubject
      .pipe(
        debounceTime(3000),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(async (search) => {
        this.searchTerm.set(search);
        await this.refresh(0);
      });

    await this.refresh();
  }

  /**
   * Limpieza al abandonar la página.
   */
  ngOnDestroy(): void {

    ++this.formRequestId;

    this.breadcrumbTitle.clearPageTitle();
  }

  /**
   * Consultar materias particulares.
   */
  async refresh(page = this.currentPage()): Promise<void> {

    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {

      const rows = await firstValueFrom(
        this.service.listSubjectsPaginated(page, size, sortBy, sortDirection, searchTerm),
      );

      // Si la ultima página termina sin registros, recarga la anterior
      if ((page > 0) && (rows.content.length === 0)) {
        await this.refresh(page - 1);
        return;
      }

      this.items.set(rows.content ?? []);
      this.currentPage.set(rows.page);
      this.totalElements.set(rows.totalElements);
      this.totalPages.set(rows.totalPages);

      // Mantener únicamente selecciones de filas existentes.

      const validIds = new Set(
        this.items().map((item) => String(item.id)),
      );

      this.selectedIds.update((ids) =>
        ids.filter((id) => validIds.has(id)),
      );

    } catch (error) {

      console.error(
        'Error al consultar materias particulares:',
        error,
      );

      this.errorMessage.set(
        this.getErrorMessage(
          error,
          'No fue posible consultar las materias particulares.',
        ),
      );

    } finally {

      this.isLoading.set(false);
    }
  }

  async onPageChange(page: number): Promise<void> {
    if (
      page < 0 ||
      page >= this.totalPages() ||
      page === this.currentPage()
    ) {
      return;
    }

    await this.refresh(page);
  }

  async onPageSizeChange(size: number): Promise<void> {
    if (size === this.pageSize()) {
      return;
    }

    this.pageSize.set(size);
    this.currentPage.set(0);

    await this.refresh(0);
  }

  async onSortChange(event: DataTableSortEvent): Promise<void> {
    this.sortBy.set(event.columnId);
    this.sortDirection.set(event.direction ?? 'asc');

    await this.refresh(0);
  }

  onSearchChange(event: DataTableSearchEvent<ParticularSubjectItem>): void {
    this.currentPage.set(0);
    this.selectedIds.set([]);
    this.searchSubject.next(event.searchTerm);
  }

  /**
   * Abrir formulario de creación.
   */
  async openCreateForm(): Promise<void> {

    this.selectedItem.set(null);

    this.errorMessage.set(null);

    this.formError.set('');

    this.subjectTypes.set([]);

    this.showForm.set(true);

    await this.loadFormData();
  }

  /**
   * Abrir formulario de edición.
   */
  async openEditForm(
    item: ParticularSubjectItem,
  ): Promise<void> {

    this.selectedItem.set(item);

    this.errorMessage.set(null);

    this.formError.set('');

    this.subjectTypes.set([]);

    this.showForm.set(true);

    await this.loadFormData(item.id);
  }

  /**
   * Cargar catálogo de tipos de materia
   * e información del registro al editar.
   */
  private async loadFormData(
    id?: number,
  ): Promise<void> {

    const requestId = ++this.formRequestId;

    this.isLoadingForm.set(true);

    this.formError.set('');

    try {

      const [types, subject] = await Promise.all([

        firstValueFrom(
          this.service.listSubjectTypes(),
        ),

        id != null
          ? firstValueFrom(
              this.service.getSubjectById(id),
            )
          : Promise.resolve(null),

      ]);

      // Descartar respuestas de formularios anteriores.

      if (
        requestId !== this.formRequestId ||
        !this.showForm()
      ) {
        return;
      }

      if (id != null && !subject) {

        this.formError.set(
          'No fue posible recuperar la materia particular.',
        );

        return;
      }

      this.subjectTypes.set(types ?? []);

      if (id != null && subject) {

        this.selectedItem.set(subject);
      }

      if (this.subjectTypes().length === 0) {

        this.formError.set(
          'No hay tipos de materia disponibles.',
        );
      }

    } catch (error) {

      if (requestId !== this.formRequestId) {
        return;
      }

      console.error(
        'Error al cargar el formulario:',
        error,
      );

      this.formError.set(
        this.getErrorMessage(
          error,
          'No fue posible cargar la información del formulario.',
        ),
      );

    } finally {

      if (requestId === this.formRequestId) {

        this.isLoadingForm.set(false);
      }
    }
  }

  /**
   * Cerrar formulario.
   */
  closeForm(): void {

    if (this.isSaving()) {
      return;
    }

    ++this.formRequestId;

    this.selectedItem.set(null);

    this.subjectTypes.set([]);

    this.showForm.set(false);

    this.isLoadingForm.set(false);

    this.formError.set('');

    this.errorMessage.set(null);
  }

  /**
   * Guardar o actualizar materia particular.
   */
  async onSave(
    payload: ParticularSubjectFormData,
  ): Promise<void> {

    if (
      this.isSaving() ||
      this.isLoadingForm() ||
      !this.showForm() ||
      this.subjectTypes().length === 0
    ) {
      return;
    }

    this.isSaving.set(true);

    this.formError.set('');

    let saved = false;

    try {

      const selected = this.selectedItem();

      if (selected?.id) {

        await firstValueFrom(
          this.service.updateSubject(
            selected.id,
            payload,
          ),
        );

      } else {

        await firstValueFrom(
          this.service.saveSubject(payload),
        );
      }

      saved = true;

    } catch (error) {

      console.error(
        'Error al guardar la materia particular:',
        error,
      );

      this.formError.set(
        this.getErrorMessage(
          error,
          'No fue posible guardar la materia particular.',
        ),
      );

    } finally {

      this.isSaving.set(false);
    }

    if (saved) {

      this.closeForm();

      await this.refresh();
    }
  }

  /**
   * Solicitar eliminación individual.
   */
  requestDelete(
    item: ParticularSubjectItem,
  ): void {

    if (this.isDeleting()) {
      return;
    }

    this.errorMessage.set(null);

    this.selectedItem.set(item);

    this.idsToDelete.set([item.id]);

    this.showDeleteModal.set(true);
  }

  /**
   * Solicitar eliminación múltiple.
   */
  requestBulkDelete(ids: number[]): void {

    if (!ids.length || this.isDeleting()) {
      return;
    }

    this.errorMessage.set(null);

    const uniqueIds = [...new Set(ids)];

    const selected =
      uniqueIds.length === 1
        ? this.items().find(
            (item) => item.id === uniqueIds[0],
          ) ?? null
        : null;

    this.selectedItem.set(selected);

    this.idsToDelete.set(uniqueIds);

    this.showDeleteModal.set(true);
  }

  /**
   * Cancelar eliminación.
   */
  closeDeleteModal(): void {

    if (this.isDeleting()) {
      return;
    }

    this.resetDeleteState();
  }

  /**
   * Confirmar eliminación.
   */
  async confirmDelete(): Promise<void> {

    const ids = this.idsToDelete();

    if (!ids.length || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);

    this.errorMessage.set(null);

    try {

      if (ids.length === 1) {

        await firstValueFrom(
          this.service.deleteSubject(ids[0]),
        );

      } else {

        await firstValueFrom(
          this.service.deleteSubjects(ids),
        );
      }

      this.selectedIds.set([]);

      this.resetDeleteState();

      await this.refresh();

    } catch (error) {

      console.error(
        'Error al eliminar materias particulares:',
        error,
      );

      this.resetDeleteState();

      this.errorMessage.set(
        this.getErrorMessage(
          error,
          'No fue posible eliminar las materias particulares.',
        ),
      );

    } finally {

      this.isDeleting.set(false);
    }
  }

  /**
   * Actualizar selección de registros.
   */
  onSelectedIdsChange(ids: string[]): void {

    this.selectedIds.set(ids);
  }

  /**
   * Limpiar estado de eliminación.
   */
  private resetDeleteState(): void {

    this.showDeleteModal.set(false);

    this.idsToDelete.set([]);

    this.selectedItem.set(null);
  }

  /**
   * Recuperar mensajes de error del backend.
   */
  private getErrorMessage(
    error: unknown,
    fallback: string,
  ): string {

    if (error instanceof HttpErrorResponse) {

      const body = error.error;

      if (
        typeof body?.message === 'string' &&
        body.message.trim()
      ) {
        return body.message;
      }

      if (error.status === 403) {
        return 'No tiene permisos para realizar esta operación.';
      }
    }

    return fallback;
  }
}