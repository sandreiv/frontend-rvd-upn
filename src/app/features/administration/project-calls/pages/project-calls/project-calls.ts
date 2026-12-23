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
import { ProjectCallsForm } from '../../components/project-calls-form/project-calls-form';
import { ProjectCallsTable } from '../../components/project-calls-table/project-calls-table';
import { ProjectCallsService } from '../../data/project-calls.service';
import {
  ProjectCallFormData,
  ProjectCallItem,
} from '../../model/project-calls.model';
import { DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent } from '../../../../../shared/ui/data-table/table.types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-project-calls',
  imports: [SectionFrame, ProjectCallsTable, ProjectCallsForm, NewModal],
  templateUrl: './project-calls.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectCalls implements OnInit, OnDestroy {
  private readonly projectCallsService = inject(ProjectCallsService);
  private readonly breadcrumbTitle = inject(BreadcrumbTitle);

  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject = new Subject<string>();
  readonly searchTerm = signal('');

  readonly projectCalls = signal<ProjectCallItem[]>([]);
  readonly selectedProjectCallIds = signal<string[]>([]);
  readonly selectedProjectCall = signal<ProjectCallItem | null>(null);

  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sortBy = signal<string>('');
  readonly sortDirection = signal<DataTableSortDirection>('asc');

  readonly showForm = signal(false);
  readonly showDeleteModal = signal(false);

  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);

  readonly idsToDelete = signal<number[]>([]);

  readonly deleteModalTitle = computed(() =>
    this.idsToDelete().length > 1
      ? 'Eliminar grupos de proyectos'
      : 'Eliminar grupo de proyectos',
  );

  readonly deleteModalMessage = computed(() => {
    const count = this.idsToDelete().length;

    if (count > 1) {
      return `¿Seguro que deseas eliminar los ${count} grupos de proyectos seleccionados?`;
    }

    return `¿Seguro que deseas eliminar el grupo de proyectos "${this.selectedProjectCall()?.nombre ?? ''}"?`;
  });

  readonly deleteModalButtonText = computed(() =>
    this.isDeleting() ? 'Eliminando...' : 'Sí, eliminar',
  );

  async ngOnInit(): Promise<void> {
    this.breadcrumbTitle.setPageTitle('Grupos de Convocatoria');

    this.searchSubject
      .pipe(
        debounceTime(3000),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(async (search) => {
        this.searchTerm.set(search);
        await this.refreshProjectCalls(0);
      });

    await this.refreshProjectCalls();
  }

  ngOnDestroy(): void {
    this.breadcrumbTitle.clearPageTitle();
  }

  openCreateForm(): void {
    this.selectedProjectCall.set(null);
    this.showForm.set(true);
  }

  openEditForm(projectCall: ProjectCallItem): void {
    this.selectedProjectCall.set(projectCall);
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.selectedProjectCall.set(null);
  }

  async onSaveProjectCall(payload: ProjectCallFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedProjectCall();

      if (selected?.id) {
        await firstValueFrom(
          this.projectCallsService.updateProjectCall(selected.id, payload),
        );
      } else {
        await firstValueFrom(
          this.projectCallsService.saveProjectCall(payload),
        );
      }

      this.closeForm();
      await this.refreshProjectCalls();
    } catch (error) {
      console.error(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  requestDeleteProjectCall(projectCall: ProjectCallItem): void {
    this.selectedProjectCall.set(projectCall);
    this.idsToDelete.set([projectCall.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDelete(ids: number[]): void {
    if (!ids.length) {
      return;
    }

    this.selectedProjectCall.set(null);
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
      for (const id of ids) {
        await firstValueFrom(this.projectCallsService.deleteProjectCall(id));
      }

      this.selectedProjectCallIds.set([]);
      this.resetDeleteModalState();
      await this.refreshProjectCalls();
    } catch (error) {
      console.error(error);
    } finally {
      this.isDeleting.set(false);
    }
  }

  onSelectedIdsChange(ids: string[]): void {
    this.selectedProjectCallIds.set(ids);
  }

  async refreshProjectCalls(page = this.currentPage()): Promise<void> {
    this.isLoading.set(true);
    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {
      const rows = await firstValueFrom(
        this.projectCallsService.listProjectCallsPaginated(page, size, sortBy, sortDirection, searchTerm),
      );

      // Si la ultima página termina sin registros, recarga la anterior
      if ((page > 0) && (rows.content.length === 0)) {
        await this.refreshProjectCalls(page - 1);
        return;
      }

      this.projectCalls.set(rows.content ?? []);
      this.currentPage.set(rows.page);
      this.totalElements.set(rows.totalElements);
      this.totalPages.set(rows.totalPages);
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

    await this.refreshProjectCalls(page);
  }

  async onPageSizeChange(size: number): Promise<void> {
    if (size === this.pageSize()) {
      return;
    }

    this.pageSize.set(size);
    this.currentPage.set(0);

    await this.refreshProjectCalls(0);
  }

  async onSortChange(event: DataTableSortEvent): Promise<void> {
    this.sortBy.set(event.columnId);
    this.sortDirection.set(event.direction ?? 'asc');

    await this.refreshProjectCalls(0);
  }

  onSearchChange(event: DataTableSearchEvent<ProjectCallItem>): void {
    this.currentPage.set(0);
    this.selectedProjectCallIds.set([]);
    this.searchSubject.next(event.searchTerm);
  }

  private resetDeleteModalState(): void {
    this.showDeleteModal.set(false);
    this.idsToDelete.set([]);
    this.selectedProjectCall.set(null);
  }
}
