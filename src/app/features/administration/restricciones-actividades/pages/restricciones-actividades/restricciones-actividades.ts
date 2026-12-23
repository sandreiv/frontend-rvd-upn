import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { debounceTime, distinctUntilChanged, firstValueFrom, Subject } from 'rxjs';
import { BreadcrumbTitle } from '../../../../../core/service/breadcrumb-title';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { RestriccionesActividadesForm } from '../../components/restricciones-actividades-form/restricciones-actividades-form';
import { RestriccionesActividadesTable } from '../../components/restricciones-actividades-table/restricciones-actividades-table';
import { RestriccionesActividadesService } from '../../data/restricciones-actividades.service';
import {
  CatalogoOpcion,
  RestriccionActividadFormData,
  RestriccionActividadItem,
} from '../../model/restricciones-actividades.model';
import { DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent } from '../../../../../shared/ui/data-table/table.types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-restricciones-actividades',
  imports: [
    SectionFrame,
    RestriccionesActividadesTable,
    RestriccionesActividadesForm,
    NewModal,
  ],
  templateUrl:
    './restricciones-actividades.html',
  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class RestriccionesActividades
  implements OnInit, OnDestroy {

  private readonly service =
    inject(RestriccionesActividadesService);

  private readonly breadcrumbTitle =
    inject(BreadcrumbTitle);
  
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject = new Subject<string>();
  readonly searchTerm = signal('');

  readonly items =
    signal<RestriccionActividadItem[]>([]);

  readonly tiposVinculacion =
    signal<CatalogoOpcion[]>([]);

  readonly actividades =
    signal<CatalogoOpcion[]>([]);

  readonly selectedIds =
    signal<string[]>([]);

  readonly selectedItem =
    signal<RestriccionActividadItem | null>(
      null,
    );
  
  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sortBy = signal<string>('');
  readonly sortDirection = signal<DataTableSortDirection>('asc');

  readonly showForm =
    signal(false);

  readonly showDeleteModal =
    signal(false);

  readonly isLoading =
    signal(false);

  readonly isSaving =
    signal(false);

  readonly isDeleting =
    signal(false);

  readonly idsToDelete =
    signal<number[]>([]);

  readonly deleteModalTitle =
    computed(() =>
      this.idsToDelete().length > 1
        ? 'Eliminar restricciones'
        : 'Eliminar restricción',
    );

  readonly deleteModalMessage =
    computed(() => {

      const count =
        this.idsToDelete().length;

      if (count > 1) {
        return `¿Seguro que deseas eliminar las ${count} restricciones seleccionadas?`;
      }

      const item =
        this.selectedItem();

      return `¿Seguro que deseas eliminar la restricción de la actividad "${item?.tipoActividad ?? ''}" para el tipo de vinculación "${item?.tipoVinculacion ?? ''}"?`;
    });

  readonly deleteModalButtonText =
    computed(() =>
      this.isDeleting()
        ? 'Eliminando...'
        : 'Sí, eliminar',
    );

  async ngOnInit():
    Promise<void> {

    this.breadcrumbTitle.setPageTitle(
      'Restricciones de actividades',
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

    await Promise.all([
      this.loadCatalogs(),
      this.refresh()
    ]);
  }

  ngOnDestroy(): void {
    this.breadcrumbTitle
      .clearPageTitle();
  }

  openCreateForm(): void {
    this.selectedItem.set(null);
    this.showForm.set(true);
  }

  openEditForm(
    item: RestriccionActividadItem,
  ): void {
    this.selectedItem.set(item);
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.selectedItem.set(null);
  }

  async onSave(
    payload: RestriccionActividadFormData,
  ): Promise<void> {

    if (this.isSaving()) {
      return;
    }

    this.isSaving.set(true);

    try {
      const selected =
        this.selectedItem();

      if (selected?.id) {
        await firstValueFrom(
          this.service.update(
            selected.id,
            payload,
          ),
        );
      } else {
        await firstValueFrom(
          this.service.save(
            payload,
          ),
        );
      }

      this.closeForm();
      await this.refresh();

    } catch (error) {
      console.error(error);

    } finally {
      this.isSaving.set(false);
    }
  }

  requestDelete(
    item: RestriccionActividadItem,
  ): void {

    this.selectedItem.set(item);

    this.idsToDelete.set([
      item.id,
    ]);

    this.showDeleteModal.set(true);
  }

  requestBulkDelete(
    ids: number[],
  ): void {

    if (!ids.length) {
      return;
    }

    const selected =
      ids.length === 1
        ? this.items().find(
            (item) =>
              item.id === ids[0],
          ) ?? null
        : null;

    this.selectedItem.set(selected);

    this.idsToDelete.set(ids);

    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {

    if (this.isDeleting()) {
      return;
    }

    this.resetDeleteState();
  }

  async confirmDelete():
    Promise<void> {

    const ids =
      this.idsToDelete();

    if (
      !ids.length ||
      this.isDeleting()
    ) {
      return;
    }

    this.isDeleting.set(true);

    try {
      if (ids.length === 1) {
        await firstValueFrom(
          this.service.delete(
            ids[0],
          ),
        );
      } else {
        await firstValueFrom(
          this.service.deleteBulk(
            { ids },
          ),
        );
      }

      this.selectedIds.set([]);

      this.resetDeleteState();

      await this.refresh();

    } catch (error) {
      console.error(error);

    } finally {
      this.isDeleting.set(false);
    }
  }

  onSelectedIdsChange(
    ids: string[],
  ): void {
    this.selectedIds.set(ids);
  }

  async refresh(page = this.currentPage()):
    Promise<void> {

    this.isLoading.set(true);
    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {
      const rows =
        await firstValueFrom(
          this.service.listPaginated(page, size, sortBy, sortDirection, searchTerm),
        );
      
      // Si la ultima página termina sin registros, recarga la anterior
      if ((page > 0) && (rows.content.length === 0)) {
        await this.refresh(page - 1);
        return;
      }

      this.items.set(
        rows.content ?? [],
      );
      this.currentPage.set(rows.page);
      this.totalElements.set(rows.totalElements);
      this.totalPages.set(rows.totalPages);
    } catch (error) {
      console.error(error);

    } finally {
      this.isLoading.set(false);
    }
  }

  private async loadCatalogs():
    Promise<void> {

    try {
      const [
        tiposVinculacion,
        actividades,
      ] = await Promise.all([
        firstValueFrom(
          this.service.tiposVinculacion(),
        ),
        firstValueFrom(
          this.service.actividadesPrimerNivel(),
        ),
      ]);

      this.tiposVinculacion.set(
        tiposVinculacion ?? [],
      );

      this.actividades.set(
        actividades ?? [],
      );

    } catch (error) {
      console.error(error);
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

  onSearchChange(event: DataTableSearchEvent<RestriccionActividadItem>): void {
    this.currentPage.set(0);
    this.selectedIds.set([]);
    this.searchSubject.next(event.searchTerm);
  }

  private resetDeleteState():
    void {

    this.showDeleteModal.set(false);

    this.idsToDelete.set([]);

    this.selectedItem.set(null);
  }
}
