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

import { StatesForm } from '../../components/states-form/states-form';

import { NextStatesForm } from '../../components/next-states-form/next-states-form';

import { StatesTable } from '../../components/states-table/states-table';

import { StatesService } from '../../data/states.service';

import {
  StateFormData,
  StateItem,
  NextStatesFormData,
} from '../../model/states.model';
import { DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent } from '../../../../../shared/ui/data-table/table.types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-states',
  imports: [
    SectionFrame,
    StatesTable,
    StatesForm,
    NextStatesForm,
    NewModal,
  ],
  templateUrl: './states.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class States implements OnInit, OnDestroy {

  private readonly statesService =
    inject(StatesService);

  private readonly breadcrumbTitle =
    inject(BreadcrumbTitle);

  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject = new Subject<string>();
  readonly searchTerm = signal('');

  readonly states = signal<StateItem[]>([]);
  readonly catalogStates = signal<StateItem[]>([]);

  readonly selectedStateIds = signal<string[]>([]);

  readonly selectedState = signal<StateItem | null>(null);

  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sortBy = signal<string>('orden');
  readonly sortDirection = signal<DataTableSortDirection>('asc');

  readonly showForm = signal(false);

  readonly nextStatesOrigin = signal<StateItem | null>(null);

  readonly initialNextStates = signal<StateItem[]>([]);

  readonly isLoadingNextStates = signal(false);

  readonly isSavingNextStates = signal(false);

  readonly nextStatesError = signal('');

  readonly nextStatesLoaded = signal(false);

  private nextStatesRequestId = 0;

  readonly showDeleteModal = signal(false);

  readonly isLoading = signal(false);

  readonly isSaving = signal(false);

  readonly isDeleting = signal(false);

  readonly idsToDelete = signal<number[]>([]);

  readonly deleteModalTitle = computed(() =>
    this.idsToDelete().length > 1
      ? 'Eliminar estados'
      : 'Eliminar estado',
  );

  readonly deleteModalMessage = computed(() => {

    const count = this.idsToDelete().length;

    if (count > 1) {
      return `¿Seguro que deseas eliminar los ${count} estados seleccionados?`;
    }

    const name = this.selectedState()?.nombre;

    return name
      ? `¿Seguro que deseas eliminar el estado "${name}"?`
      : '¿Seguro que deseas eliminar el estado seleccionado?';
  });

  readonly deleteModalButtonText = computed(() =>
    this.isDeleting()
      ? 'Eliminando...'
      : 'Sí, eliminar',
  );

  async ngOnInit(): Promise<void> {
    this.breadcrumbTitle.setPageTitle('Estados');

    this.searchSubject
      .pipe(
        debounceTime(3000),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(async (search) => {
        this.searchTerm.set(search);
        await this.refreshStates(0);
      });

    await Promise.all([
      this.loadAllStates(),
      this.refreshStates(),
    ]);
  }

  private async loadAllStates(): Promise<void> {
    try {
      const rows = await firstValueFrom(
        this.statesService.listStates(),
      );
      this.catalogStates.set(rows ?? []);
    } catch (error) {
      console.error(error);
    }
  }

  ngOnDestroy(): void {
    this.breadcrumbTitle.clearPageTitle();
  }

  openCreateForm(): void {

    this.selectedState.set(null);

    this.showForm.set(true);
  }

  openEditForm(state: StateItem): void {

    this.selectedState.set(state);

    this.showForm.set(true);
  }

  closeForm(): void {

    this.showForm.set(false);

    this.selectedState.set(null);
  }

  async openNextStatesForm(state: StateItem): Promise<void> {

    const requestId = ++this.nextStatesRequestId;

    this.initialNextStates.set([]);

    this.nextStatesError.set('');

    this.nextStatesLoaded.set(false);

    this.isLoadingNextStates.set(true);

    this.nextStatesOrigin.set(state);

    try {

        const rows = await firstValueFrom(
        this.statesService.listNextStates(state.id),
        );

        if (requestId !== this.nextStatesRequestId) {
        return;
        }

        this.initialNextStates.set(rows ?? []);

        this.nextStatesLoaded.set(true);

    } catch (error) {

        if (requestId !== this.nextStatesRequestId) {
        return;
        }

        console.error(error);

        this.nextStatesError.set(
        'No fue posible consultar los estados siguientes. Cancela e intenta nuevamente.',
        );

    } finally {

        if (requestId === this.nextStatesRequestId) {

        this.isLoadingNextStates.set(false);

        }
    }
  }

  closeNextStatesForm(): void {

    if (this.isSavingNextStates()) {
        return;
    }

    this.resetNextStatesForm();
  }

  private resetNextStatesForm(): void {

    this.nextStatesRequestId++;

    this.nextStatesOrigin.set(null);

    this.initialNextStates.set([]);

    this.nextStatesError.set('');

    this.nextStatesLoaded.set(false);

    this.isLoadingNextStates.set(false);
  }

  async onSaveNextStates(
    payload: NextStatesFormData,
    ): Promise<void> {

    const origin = this.nextStatesOrigin();

    if (
        !origin ||
        this.isSavingNextStates() ||
        this.isLoadingNextStates() ||
        !this.nextStatesLoaded()
    ) {
        return;
    }

    this.isSavingNextStates.set(true);

    this.nextStatesError.set('');

    try {

        await firstValueFrom(
        this.statesService.saveNextStates(
            origin.id,
            payload,
        ),
        );

        this.resetNextStatesForm();

        await this.refreshStates();

    } catch (error) {

        console.error(error);

        this.nextStatesError.set(
        'No fue posible guardar los estados siguientes.',
        );

    } finally {

        this.isSavingNextStates.set(false);
    }
  }

  async onSaveState(
    payload: StateFormData,
  ): Promise<void> {

    if (this.isSaving()) {
      return;
    }

    this.isSaving.set(true);

    try {

      const selected = this.selectedState();

      if (selected?.id) {

        await firstValueFrom(
          this.statesService.updateState(
            selected.id,
            payload,
          ),
        );

      } else {

        await firstValueFrom(
          this.statesService.saveState(payload),
        );
      }

      this.closeForm();

      await Promise.all([
        this.loadAllStates(),
        this.refreshStates(),
      ]);

    } catch (error) {

      console.error(error);

    } finally {

      this.isSaving.set(false);
    }
  }

  requestDeleteState(state: StateItem): void {

    this.selectedState.set(state);

    this.idsToDelete.set([state.id]);

    this.showDeleteModal.set(true);
  }

  requestBulkDelete(ids: number[]): void {

    if (!ids.length) {
      return;
    }

    this.selectedState.set(
      ids.length === 1
        ? this.states().find(
            (state) => state.id === ids[0],
          ) ?? null
        : null,
    );

    this.idsToDelete.set(ids);

    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {

    if (this.isDeleting()) {
      return;
    }

    this.resetDeleteModalState();
  }

  async confirmDelete(): Promise<void> {

    const ids = this.idsToDelete();

    if (!ids.length || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);

    try {

      if (ids.length === 1) {

        await firstValueFrom(
          this.statesService.deleteState(ids[0]),
        );

      } else {

        await firstValueFrom(
          this.statesService.deleteStates(ids),
        );
      }

      this.selectedStateIds.set([]);

      this.resetDeleteModalState();

      await Promise.all([
        this.loadAllStates(),
        this.refreshStates(),
      ]);

    } catch (error) {

      console.error(error);

    } finally {

      this.isDeleting.set(false);
    }
  }

  onSelectedIdsChange(ids: string[]): void {

    this.selectedStateIds.set(ids);
  }

  async refreshStates(page = this.currentPage()): Promise<void> {

    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {

      const rows = await firstValueFrom(
        this.statesService.listStatesPagination(page, size, sortBy, sortDirection, searchTerm),
      );

      // Si la ultima página termina sin registros, recarga la anterior
      if ((page > 0) && (rows.content.length === 0)) {
        await this.refreshStates(page - 1);
        return;
      }

      this.states.set(rows.content ?? []);
      this.currentPage.set(rows.page);
      this.totalElements.set(rows.totalElements);
      this.totalPages.set(rows.totalPages);
      this.selectedStateIds.set([]);

    } catch (error) {

      console.error(error);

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

    await this.refreshStates(page);
  }

  async onPageSizeChange(size: number): Promise<void> {
    if (size === this.pageSize()) {
      return;
    }

    this.pageSize.set(size);
    this.currentPage.set(0);

    await this.refreshStates(0);
  }

  async onSortChange(event: DataTableSortEvent): Promise<void> {
    this.sortBy.set(event.columnId);
    this.sortDirection.set(event.direction ?? 'asc');

    await this.refreshStates(0);
  }

  onSearchChange(event: DataTableSearchEvent<StateItem>): void {
    this.currentPage.set(0);
    this.selectedStateIds.set([]);
    this.searchSubject.next(event.searchTerm);
  }

  private resetDeleteModalState(): void {

    this.showDeleteModal.set(false);

    this.idsToDelete.set([]);

    this.selectedState.set(null);
  }
}