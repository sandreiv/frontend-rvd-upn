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

import { debounceTime, distinctUntilChanged, firstValueFrom, forkJoin, Subject } from 'rxjs';

import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';

import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';

import { BreadcrumbTitle } from '../../../../../core/service/breadcrumb-title';

import { LinkageTypesService } from '../../data/linkage-types.service';

import {
  LinkageTypeItem,
  LinkageTypeTableItem,
  LinkageTypeFormData,
  LinkageTypeCatalogs,
} from '../../model/linkage-types.model';

import { LinkageTypesTable } from '../../components/linkage-types-table/linkage-types-table';

import { LinkageTypesForm } from '../../components/linkage-types-form/linkage-types-form';
import { DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent } from '../../../../../shared/ui/data-table/table.types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';


@Component({
  selector: 'app-linkage-types',
  standalone: true,
  imports: [
    SectionFrame,
    NewModal,
    LinkageTypesTable,
    LinkageTypesForm,
  ],
  templateUrl: './linkage-types.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkageTypes implements OnInit, OnDestroy {

  private readonly service = inject(LinkageTypesService);

  private readonly breadcrumbTitle = inject(BreadcrumbTitle);

  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject = new Subject<string>();
  readonly searchTerm = signal('');


  // Información de los registros.

  readonly items = signal<LinkageTypeItem[]>([]);

  readonly selectedIds = signal<string[]>([]);

  readonly selectedItem = signal<LinkageTypeItem | null>(null);

  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sortBy = signal<string>('');
  readonly sortDirection = signal<DataTableSortDirection>('asc');


  // Catálogos del módulo.

  readonly catalogs = signal<LinkageTypeCatalogs>({

    classifications: [],

    dedications: [],

    contractTypes: [],

    paymentTypes: [],

    hourTypes: [],

  });


  // Estados de la interfaz.

  readonly showForm = signal(false);

  readonly showDeleteModal = signal(false);

  readonly isLoading = signal(false);

  readonly isLoadingForm = signal(false);

  readonly isSaving = signal(false);

  readonly isDeleting = signal(false);


  // Mensajes.

  readonly errorMessage = signal<string | null>(null);

  readonly formError = signal('');

  readonly successMessage = signal<string | null>(null);


  // Control de solicitudes del formulario.

  private formRequestId = 0;

  private destroyed = false;


  // Registros pendientes de eliminación.

  readonly idsToDelete = signal<number[]>([]);


  /*
   * CONSTRUIR REGISTROS PARA LA TABLA
   */

  readonly tableItems = computed<LinkageTypeTableItem[]>(() => {

    const catalogs = this.catalogs();

    const classifications = new Map(
      catalogs.classifications.map(
        (item) => [item.id, item.descripcion],
      ),
    );

    const dedications = new Map(
      catalogs.dedications.map(
        (item) => [item.id, item.descripcion],
      ),
    );

    const contractTypes = new Map(
      catalogs.contractTypes.map(
        (item) => [
          this.normalizeEnum(item.valor),
          item.descripcion,
        ],
      ),
    );

    const paymentTypes = new Map(
      catalogs.paymentTypes.map(
        (item) => [
          this.normalizeEnum(item.valor),
          item.descripcion,
        ],
      ),
    );

    const hourTypes = new Map(
      catalogs.hourTypes.map(
        (item) => [
          this.normalizeEnum(item.valor),
          item.descripcion,
        ],
      ),
    );

    return this.items().map((item) => ({

      ...item,

      descripcionClasificacionDocente:

        classifications.get(
          item.idClasificacionDocente,
        ) ??
        String(item.idClasificacionDocente ?? '—'),

      descripcionDedicacionDocente:

        dedications.get(
          item.idDedicacionDocente,
        ) ??
        String(item.idDedicacionDocente ?? '—'),

      descripcionTipoContrato:

        contractTypes.get(
          this.normalizeEnum(item.tipoContrato),
        ) ??
        item.tipoContrato ??
        '—',

      descripcionFormaPago:

        paymentTypes.get(
          this.normalizeEnum(item.formaPago),
        ) ??
        item.formaPago ??
        '—',

      descripcionTipoHoras:

        hourTypes.get(
          this.normalizeEnum(item.tipoHoras),
        ) ??
        item.tipoHoras ??
        '—',

    }));

  });


  /*
   * VERIFICAR DISPONIBILIDAD DE CATALOGOS
   */

  readonly catalogsReady = computed(() => {

    const catalogs = this.catalogs();

    return (

      catalogs.classifications.length > 0 &&

      catalogs.dedications.length > 0 &&

      catalogs.contractTypes.length > 0 &&

      catalogs.paymentTypes.length > 0 &&

      catalogs.hourTypes.length > 0

    );

  });


  /*
   * CONFIGURACION DEL MODAL DE ELIMINACION
   */

  readonly deleteModalTitle = computed(() =>

    this.idsToDelete().length > 1

      ? 'Eliminar tipos de vinculación'

      : 'Eliminar tipo de vinculación',

  );


  readonly deleteModalMessage = computed(() => {

    const ids = this.idsToDelete();

    if (ids.length > 1) {

      return `¿Seguro que deseas eliminar los ${ids.length} tipos de vinculación seleccionados?`;

    }

    const item = this.tableItems().find(
      (row) => row.id === ids[0],
    );

    if (!item) {

      return '¿Seguro que deseas eliminar el tipo de vinculación seleccionado?';

    }

    return `¿Seguro que deseas eliminar el tipo de vinculación ${item.descripcionClasificacionDocente} - ${item.descripcionDedicacionDocente}?`;

  });


  readonly deleteModalButtonText = computed(() =>

    this.isDeleting()

      ? 'Eliminando...'

      : 'Sí, eliminar',

  );


  /*
   * INICIALIZACION DE LA PAGINA
   */

  async ngOnInit(): Promise<void> {

    this.breadcrumbTitle.setPageTitle(
      'Tipos de vinculación',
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


  /*
   * LIMPIEZA AL ABANDONAR LA PAGINA
   */

  ngOnDestroy(): void {

    this.destroyed = true;

    ++this.formRequestId;

    this.breadcrumbTitle.clearPageTitle();

  }


  /*
   * CONSULTAR REGISTROS Y CATALOGOS
   */

  async refresh(page = this.currentPage()): Promise<void> {

    if (this.isLoading() || this.destroyed) {

      return;

    }

    this.isLoading.set(true);

    this.errorMessage.set(null);

    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {

      const result = await firstValueFrom(

        forkJoin({

          items: this.service.listLinkageTypesPaginated(page, size, sortBy, sortDirection, searchTerm),

          catalogs: this.service.loadCatalogs(),

        }),

      );

      if (this.destroyed) {

        return;

      }

      // Si la ultima página termina sin registros, recarga la anterior
      if ((page > 0) && (result.items.content.length === 0)) {
        await this.refresh(page - 1);
        return;
      }

      this.items.set(result.items.content ?? []);
      this.currentPage.set(result.items.page);
      this.totalElements.set(result.items.totalElements);
      this.totalPages.set(result.items.totalPages);

      this.catalogs.set(result.catalogs);


      // Conservar únicamente selecciones existentes.

      const validIds = new Set(

        this.items().map(
          (item) => String(item.id),
        ),

      );

      this.selectedIds.update((ids) =>

        ids.filter(
          (id) => validIds.has(id),
        ),

      );

    } catch (error) {

      if (this.destroyed) {

        return;

      }

      console.error(
        'Error al consultar tipos de vinculación:',
        error,
      );

      this.errorMessage.set(

        this.getErrorMessage(

          error,

          'No fue posible consultar los tipos de vinculación y sus catálogos.',

        ),

      );

    } finally {

      if (!this.destroyed) {

        this.isLoading.set(false);

      }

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

  onSearchChange(event: DataTableSearchEvent<LinkageTypeItem>): void {
    this.currentPage.set(0);
    this.selectedIds.set([]);
    this.searchSubject.next(event.searchTerm);
  }


  /*
   * ABRIR FORMULARIO DE CREACION
   */

  async openCreateForm(): Promise<void> {

    if (
      this.isLoading() ||
      this.isSaving() ||
      this.isDeleting() ||
      this.showDeleteModal()
    ) {

      return;

    }

    this.selectedItem.set(null);

    this.errorMessage.set(null);

    this.successMessage.set(null);

    this.formError.set('');

    this.showForm.set(true);

    await this.loadFormData();

  }


  /*
   * ABRIR FORMULARIO DE EDICION
   */

  async openEditForm(
    item: LinkageTypeItem,
  ): Promise<void> {

    if (
      this.isLoading() ||
      this.isSaving() ||
      this.isDeleting() ||
      this.showDeleteModal()
    ) {

      return;

    }

    this.selectedItem.set(item);

    this.errorMessage.set(null);

    this.successMessage.set(null);

    this.formError.set('');

    this.showForm.set(true);

    await this.loadFormData(item.id);

  }


  /*
   * CARGAR INFORMACION DEL FORMULARIO
   */

  private async loadFormData(
    id?: number,
  ): Promise<void> {

    const requestId = ++this.formRequestId;

    this.isLoadingForm.set(true);

    this.formError.set('');

    try {

      const [catalogs, item] = await Promise.all([

        firstValueFrom(
          this.service.loadCatalogs(),
        ),

        id != null

          ? firstValueFrom(
              this.service.getLinkageTypeById(id),
            )

          : Promise.resolve(null),

      ]);


      // Descartar respuestas de formularios anteriores.

      if (
        this.destroyed ||
        requestId !== this.formRequestId ||
        !this.showForm()
      ) {

        return;

      }

      if (id != null && !item) {

        throw new Error(
          'No fue posible recuperar el tipo de vinculación.',
        );

      }

      this.catalogs.set(catalogs);

      if (item) {

        this.selectedItem.set(item);

      }

      if (!this.catalogsReady()) {

        this.formError.set(
          'No están disponibles todos los catálogos necesarios.',
        );

      }

      this.isLoadingForm.set(false);

    } catch (error) {

      if (
        this.destroyed ||
        requestId !== this.formRequestId
      ) {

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

      // Cerrar el formulario para evitar editar datos desactualizados.

      this.showForm.set(false);

      this.selectedItem.set(null);

      this.isLoadingForm.set(false);

      this.errorMessage.set(this.formError());

    }

  }


  /*
   * CERRAR FORMULARIO
   */

  closeForm(): void {

    if (this.isSaving()) {

      return;

    }

    ++this.formRequestId;

    this.selectedItem.set(null);

    this.showForm.set(false);

    this.isLoadingForm.set(false);

    this.formError.set('');

  }


  /*
   * GUARDAR O ACTUALIZAR
   */

  async onSave(
    payload: LinkageTypeFormData,
  ): Promise<void> {

    if (
      this.isSaving() ||
      this.isLoadingForm() ||
      !this.showForm() ||
      !this.catalogsReady()
    ) {

      return;

    }

    this.isSaving.set(true);

    this.formError.set('');

    this.successMessage.set(null);

    const selected = this.selectedItem();

    let saved = false;

    try {

      if (selected?.id) {

        await firstValueFrom(

          this.service.updateLinkageType(

            selected.id,

            payload,

          ),

        );

      } else {

        await firstValueFrom(

          this.service.saveLinkageType(payload),

        );

      }

      saved = true;

    } catch (error) {

      if (!this.destroyed) {

        console.error(
          'Error al guardar tipo de vinculación:',
          error,
        );

        this.formError.set(

          this.getErrorMessage(

            error,

            'No fue posible guardar el tipo de vinculación.',

          ),

        );

      }

    } finally {

      this.isSaving.set(false);

    }

    if (saved && !this.destroyed) {

      this.closeForm();

      this.successMessage.set(

        selected?.id

          ? 'Tipo de vinculación actualizado correctamente.'

          : 'Tipo de vinculación registrado correctamente.',

      );

      await this.refresh();

    }

  }


  /*
   * SOLICITAR ELIMINACION INDIVIDUAL
   */

  requestDelete(
    item: LinkageTypeItem,
  ): void {

    if (
      this.isDeleting() ||
      this.isSaving() ||
      this.isLoading() ||
      this.showForm()
    ) {

      return;

    }

    this.errorMessage.set(null);

    this.successMessage.set(null);

    this.idsToDelete.set([item.id]);

    this.showDeleteModal.set(true);

  }


  /*
   * SOLICITAR ELIMINACION MULTIPLE
   */

  requestBulkDelete(
    ids: number[],
  ): void {

    if (
      !ids.length ||
      this.isDeleting() ||
      this.isSaving() ||
      this.isLoading() ||
      this.showForm()
    ) {

      return;

    }

    const validIds = new Set(

      this.items().map(
        (item) => item.id,
      ),

    );

    const uniqueIds = [...new Set(ids)].filter(

      (id) =>
        Number.isSafeInteger(id) &&
        id > 0 &&
        validIds.has(id),

    );

    if (!uniqueIds.length) {

      return;

    }

    this.errorMessage.set(null);

    this.successMessage.set(null);

    this.idsToDelete.set(uniqueIds);

    this.showDeleteModal.set(true);

  }


  /*
   * CANCELAR ELIMINACION
   */

  closeDeleteModal(): void {

    if (this.isDeleting()) {

      return;

    }

    this.resetDeleteState();

  }


  /*
   * CONFIRMAR ELIMINACION
   */

  async confirmDelete(): Promise<void> {

    const ids = this.idsToDelete();

    if (
      !ids.length ||
      this.isDeleting() ||
      !this.showDeleteModal()
    ) {

      return;

    }

    this.isDeleting.set(true);

    this.errorMessage.set(null);

    this.successMessage.set(null);

    try {

      if (ids.length === 1) {

        await firstValueFrom(

          this.service.deleteLinkageType(ids[0]),

        );

      } else {

        await firstValueFrom(

          this.service.deleteLinkageTypes(ids),

        );

      }

      if (this.destroyed) {

        return;

      }

      this.selectedIds.set([]);

      this.resetDeleteState();

      this.successMessage.set(

        ids.length === 1

          ? 'Tipo de vinculación eliminado correctamente.'

          : 'Tipos de vinculación eliminados correctamente.',

      );

      await this.refresh();

    } catch (error) {

      if (this.destroyed) {

        return;

      }

      console.error(
        'Error al eliminar tipos de vinculación:',
        error,
      );

      this.resetDeleteState();

      this.errorMessage.set(

        this.getErrorMessage(

          error,

          'No fue posible eliminar los tipos de vinculación seleccionados.',

        ),

      );

    } finally {

      this.isDeleting.set(false);

    }

  }


  /*
   * ACTUALIZAR REGISTROS SELECCIONADOS
   */

  onSelectedIdsChange(
    ids: string[],
  ): void {

    this.selectedIds.set(ids);

  }


  /*
   * LIMPIAR ESTADO DE ELIMINACION
   */

  private resetDeleteState(): void {

    this.showDeleteModal.set(false);

    this.idsToDelete.set([]);

  }


  /*
   * NORMALIZAR VALORES DE ENUMS
   */

  private normalizeEnum(
    value: unknown,
  ): string {

    return String(value ?? '')

      .trim()

      .toUpperCase();

  }


  /*
   * RECUPERAR MENSAJES DEL BACKEND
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

      if (error.status === 0) {

        return 'No fue posible establecer comunicación con el servidor.';

      }

    }

    return fallback;

  }

}