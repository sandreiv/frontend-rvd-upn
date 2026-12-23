import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { debounceTime, distinctUntilChanged, firstValueFrom, Subject } from 'rxjs';
import { BreadcrumbTitle } from '../../../../../core/service/breadcrumb-title';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { Icon } from '../../../../../shared/ui/icon/icon';
import type { AppIconName } from '../../../../../shared/ui/icon/icons';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { AssociationCoordinationForm } from '../../components/association-coordination/association-coordination-form/association-coordination-form';
import { AssociationCoordinationTable } from '../../components/association-coordination/association-coordination-table/association-coordination-table';
import { CoordinationAdministrationService } from '../../data/coordination-administration.service';
import { CostCenterAssignmentForm } from '../../components/cost-center-assignment/cost-center-assignment-form/cost-center-assignment-form';
import { CostCenterAssignmentTable } from '../../components/cost-center-assignment/cost-center-assignment-table/cost-center-assignment-table';
import { PersonCoordinationForm } from '../../components/person-coordination/person-coordination-form/person-coordination-form';
import { PersonCoordinationTable } from '../../components/person-coordination/person-coordination-table/person-coordination-table';
import { ProgramRestrictionForm } from '../../components/program-restriction/program-restriction-form/program-restriction-form';
import { ProgramRestrictionTable } from '../../components/program-restriction/program-restriction-table/program-restriction-table';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button } from '../../../../../shared/ui/button/button';
import { CoordinationManagementForm } from '../../components/coordination-management/coordination-management-form/coordination-management-form';
import { CoordinationManagementTable } from '../../components/coordination-management/coordination-management-table/coordination-management-table';
import { Option, Select } from '../../../../../shared/components/form/select/select';
import {
  CatalogOptionItem,
  CoordinationAdministrationTabId,
  CoordinationAssociationFormData,
  CoordinationAssociationItem,
  CostCenterAssignmentFormData,
  CostCenterAssignmentItem,
  PersonCoordinationFormData,
  PersonCoordinationItem,
  CoordinationManagementFormData,
  CoordinationManagementItem,
  ProgramRestrictionFormData,
  ProgramRestrictionItem,
} from '../../model/coordination-administration.model';
import { DataTableSearchEvent, DataTableSortDirection, DataTableSortEvent } from '../../../../../shared/ui/data-table/table.types';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

type CoordinationSwitchItem = {
  id: CoordinationAdministrationTabId;
  label: string;
  icon: AppIconName;
};

@Component({
  selector: 'app-coordination-administration',
  imports: [ReactiveFormsModule, SectionFrame, AssociationCoordinationTable, AssociationCoordinationForm, NewModal, PersonCoordinationTable, PersonCoordinationForm, Button, CoordinationManagementTable, CoordinationManagementForm, Icon, CostCenterAssignmentForm, CostCenterAssignmentTable, ProgramRestrictionForm, ProgramRestrictionTable],
  templateUrl: './coordination-administration.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoordinationAdministration implements OnInit {
  private readonly administrationService = inject(CoordinationAdministrationService);
  private readonly breadcrumbTitle = inject(BreadcrumbTitle);

  private readonly destroyRef = inject(DestroyRef);
  private readonly searchSubject = new Subject<string>();
  readonly searchTerm = signal('');

  readonly switchItems: CoordinationSwitchItem[] = [
    {
      id: 'associationCoordinations',
      label: 'Asociar programa',
      icon: 'adjustmentsHorizontal',
    },
    {
      id: 'people',
      label: 'Asociar persona',
      icon: 'user',
    },
    {
      id: 'costCenters',
      label: 'Centros de costo',
      icon: 'briefcase',
    },
    {
      id: 'programRestrictions',
      label: 'Restricción de programas',
      icon: 'lock',
    },
  ];

  readonly selectedTab = signal<CoordinationAdministrationTabId>('associationCoordinations');

  readonly associations = signal<CoordinationAssociationItem[]>([]);
  readonly selectedAssociationIds = signal<string[]>([]);
  readonly selectedAssociation = signal<CoordinationAssociationItem | null>(null);

  readonly coordinations = signal<CatalogOptionItem[]>([]);
  readonly programs = signal<CatalogOptionItem[]>([]);
  readonly costCenters = signal<CatalogOptionItem[]>([]);

  readonly showForm = signal(false);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);

  readonly showDeleteModal = signal(false);
  readonly idsToDelete = signal<number[]>([]);
  readonly associationToDelete = signal<CoordinationAssociationItem | null>(null);

  readonly selectedTabId = computed(() => this.selectedTab() as CoordinationAdministrationTabId);

  readonly costCenterAssignments = signal<CostCenterAssignmentItem[]>([]);
  readonly selectedCostCenterAssignmentIds = signal<string[]>([]);
  readonly selectedCostCenterAssignment = signal<CostCenterAssignmentItem | null>(null);

  readonly people = signal<CatalogOptionItem[]>([]);

  readonly peopleCoordinations = signal<PersonCoordinationItem[]>([]);
  readonly selectedPeopleCoordinationIds = signal<string[]>([]);
  readonly selectedPeopleCoordination = signal<PersonCoordinationItem | null>(null);

  readonly programRestrictions = signal<ProgramRestrictionItem[]>([]);
  readonly selectedProgramRestrictionIds = signal<string[]>([]);
  readonly selectedProgramRestriction = signal<ProgramRestrictionItem | null>(null);

  readonly deleteContext = signal<'associationCoordinations' | 'costCenters' | 'people' | 'programRestrictions'>('associationCoordinations');
  
  
  readonly deleteModalTitle = computed(() => {
    const multiple = this.idsToDelete().length > 1;
    if (this.deleteContext() === 'programRestrictions') {
      return multiple ? 'Eliminar restricciones' : 'Eliminar restricción';
    }
    return multiple ? 'Eliminar asociaciones' : 'Eliminar asociación';
  });

  readonly deleteModalMessage = computed(() => {
    const count = this.idsToDelete().length;

    if (this.deleteContext() === 'programRestrictions') {
      if (count > 1) {
        return `¿Seguro que deseas eliminar las ${count} restricciones seleccionadas?`;
      }
      const restriction = this.selectedProgramRestriction();
      const detail = restriction
        ? `${restriction.programa} - ${restriction.persona}`
        : '';
      return `¿Seguro que deseas eliminar la restricción ${detail}?`;
    }

    if (count > 1) {
      return `¿Seguro que deseas eliminar las ${count} asociaciones seleccionadas?`;
    }

    return `¿Seguro que deseas eliminar la asociación ${this.associationToDelete()?.coordinacion ?? ''}?`;
  });

  readonly coordinationFilterControl = new FormControl('', { nonNullable: true });

  readonly appliedCoordinationFilterId = signal<number | null>(null);

  get coordinationFilterOptions(): Option[] {
    return this.coordinations().map((item) => ({
      value: String(item.id),
      label: item.label,
    }));
  }

  readonly filteredAssociations = computed(() => {
    const idCoordinacion = this.appliedCoordinationFilterId();

    if (idCoordinacion == null) {
      return [];
    }

    return this.associations().filter(
      (item) => Number(item.idCoordinacion) === idCoordinacion,
    );
  });

  readonly filteredCostCenterAssignments = computed(() => {
    const idCoordinacion = this.appliedCoordinationFilterId();

    if (idCoordinacion == null) {
      return [];
    }

    return this.costCenterAssignments().filter(
      (item) => Number(item.idCoordinacion) === idCoordinacion,
    );
  });

  readonly filteredPeopleCoordinations = computed(() => {
    const idCoordinacion = this.appliedCoordinationFilterId();

    if (idCoordinacion == null) {
      return [];
    }

    return this.peopleCoordinations().filter(
      (item) => Number(item.idCoordinacion) === idCoordinacion,
    );
  });

  readonly filteredProgramRestrictions = computed(() => {
    const idCoordinacion = this.appliedCoordinationFilterId();

    if (idCoordinacion == null) {
      return [];
    }

    return this.programRestrictions().filter(
      (item) => Number(item.idCoordinacion) === idCoordinacion,
    );
  });

  applyCoordinationFilter(): void {
    const value = this.coordinationFilterControl.value;

    if (!value) {
      this.appliedCoordinationFilterId.set(null);
      this.closeForm();
      return;
    }

    this.appliedCoordinationFilterId.set(Number(value));
    this.closeForm();

    this.selectedAssociationIds.set([]);
    this.selectedCostCenterAssignmentIds.set([]);
    this.selectedPeopleCoordinationIds.set([]);
    this.selectedProgramRestrictionIds.set([]);
  }
    
  private hasCoordinationFilter(): boolean {
    return this.appliedCoordinationFilterId() != null;
  } 
    
    
  readonly canManageCurrentCoordination = computed(() => this.appliedCoordinationFilterId() != null);
  
  readonly associationEmptyMessage = computed(() =>
    this.canManageCurrentCoordination()
      ? 'No hay asociaciones registradas.'
      : 'Seleccione una coordinación para continuar',
  );
  readonly costCenterEmptyMessage = computed(() =>
    this.canManageCurrentCoordination()
      ? 'No hay centros de costo asignados.'
      : 'Seleccione una coordinación para continuar',
  );

  readonly peopleEmptyMessage = computed(() =>
    this.canManageCurrentCoordination()
      ? 'No hay personas asociadas.'
      : 'Seleccione una coordinación para continuar',
  );

  readonly programRestrictionsEmptyMessage = computed(() =>
    this.canManageCurrentCoordination()
      ? 'No hay restricciones de programas registradas.'
      : 'Seleccione una coordinación para continuar',
  );

  readonly coordinationViewMode = signal<'parents' | 'children' | 'internal'>('parents');

  readonly managedCoordinations = signal<CoordinationManagementItem[]>([]);
  readonly childCoordinations = signal<CoordinationManagementItem[]>([]);

  readonly selectedManagedCoordinationIds = signal<string[]>([]);
  readonly selectedChildCoordinationIds = signal<string[]>([]);

  readonly selectedManagedCoordination = signal<CoordinationManagementItem | null>(null);
  readonly selectedParentCoordination = signal<CoordinationManagementItem | null>(null);
  readonly selectedInternalCoordination = signal<CoordinationManagementItem | null>(null);

  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly sortBy = signal<string>('');
  readonly sortDirection = signal<DataTableSortDirection>('asc');

  readonly showCoordinationForm = signal(false);
  readonly showCoordinationDeleteModal = signal(false);
  readonly coordinationIdsToDelete = signal<number[]>([]);

  readonly isChildrenView = computed(() => this.coordinationViewMode() === 'children');
  readonly isInternalView = computed(() => this.coordinationViewMode() === 'internal');

  readonly isInternalParentCoordination = computed(() => {
    const coordination = this.selectedInternalCoordination();

    return coordination?.idCoordinacionPadre == null;
  });

  readonly isInternalParentAcademicCoordination = computed(() => {
    const coordination = this.selectedInternalCoordination();

    if (!coordination || !this.isInternalParentCoordination()) {
      return false;
    }

    const esAcademica = String(coordination.esAcademica ?? '')
      .trim()
      .toUpperCase();

    return ['1', 'S', 'SI', 'TRUE'].includes(esAcademica);
  });

  readonly displayedCoordinations = computed(() =>
    this.isChildrenView() ? this.childCoordinations() : this.managedCoordinations(),
  );

  readonly displayedCoordinationSelectedIds = computed(() =>
    this.isChildrenView()
      ? this.selectedChildCoordinationIds()
      : this.selectedManagedCoordinationIds(),
  );

  readonly coordinationTableEmptyMessage = computed(() =>
    this.isChildrenView()
      ? 'No hay coordinaciones hijas registradas.'
      : 'No hay coordinaciones padre registradas.',
  );

  readonly coordinationTableSearchPlaceholder = computed(() =>
    this.isChildrenView()
      ? 'Buscar coordinación hija...'
      : 'Buscar coordinación padre...',
  );

  readonly coordinationFormTitle = computed(() =>
    this.isChildrenView() ? 'Nueva coordinación hija' : 'Nueva coordinación padre',
  );

  readonly coordinationFormEditTitle = computed(() =>
    this.isChildrenView() ? 'Editar coordinación hija' : 'Editar coordinación padre',
  );

  readonly coordinationFormDescription = computed(() =>
    this.isChildrenView()
      ? `Registra una coordinación hija para ${this.selectedParentCoordination()?.unidad ?? ''}.`
      : 'Registra la información principal de la coordinación padre.',
  );

  readonly coordinationDeleteModalTitle = computed(() =>
    this.coordinationIdsToDelete().length > 1
      ? 'Eliminar coordinaciones'
      : 'Eliminar coordinación',
  );

  readonly coordinationDeleteModalMessage = computed(() => {
    const count = this.coordinationIdsToDelete().length;

    if (count > 1) {
      return `¿Seguro que deseas eliminar las ${count} coordinaciones seleccionadas?`;
    }

    return `¿Seguro que deseas eliminar la coordinación ${this.selectedManagedCoordination()?.unidad ?? ''}?`;
  });

  readonly internalCoordinationOptions = computed(() => {
    const current = this.selectedInternalCoordination();
    const options = [...this.coordinations()];

    if (current && !options.some((item) => Number(item.id) === current.id)) {
      options.unshift({
        id: current.id,
        label: current.unidad ?? '',
        codigo: null,
      });
    }

    return options;
  });


  async openChildrenView(coordination: CoordinationManagementItem): Promise<void> {
    this.selectedParentCoordination.set(coordination);
    this.selectedManagedCoordination.set(null);
    this.selectedChildCoordinationIds.set([]);
    this.showCoordinationForm.set(false);
    this.coordinationViewMode.set('children');

    this.currentPage.set(0);

    await this.refreshChildCoordinations();
  }

  async backToParentCoordinations(): Promise<void> {
    this.coordinationViewMode.set('parents');
    this.selectedParentCoordination.set(null);
    this.selectedInternalCoordination.set(null);
    this.childCoordinations.set([]);
    this.selectedChildCoordinationIds.set([]);
    this.selectedManagedCoordination.set(null);
    this.showCoordinationForm.set(false);

    this.appliedCoordinationFilterId.set(null);
    this.closeForm();

    await this.refreshParentCoordinations(0);
  }

  openInternalConfiguration(coordination: CoordinationManagementItem): void {
    this.selectedInternalCoordination.set(coordination);
    this.selectedManagedCoordination.set(null);
    this.showCoordinationForm.set(false);

    this.coordinationViewMode.set('internal');

    this.appliedCoordinationFilterId.set(coordination.id);
    this.coordinationFilterControl.setValue(String(coordination.id), {
      emitEvent: false,
    });

    this.selectTab('associationCoordinations');
    this.closeForm();

    this.selectedAssociationIds.set([]);
    this.selectedPeopleCoordinationIds.set([]);
    this.selectedProgramRestrictionIds.set([]);
  }

  openCreateCoordinationForm(): void {
    this.selectedManagedCoordination.set(null);
    this.showCoordinationForm.set(true);
  }

  openEditCoordinationForm(coordination: CoordinationManagementItem): void {
    this.selectedManagedCoordination.set(coordination);
    this.showCoordinationForm.set(true);
  }

  closeCoordinationForm(): void {
    this.showCoordinationForm.set(false);
    this.selectedManagedCoordination.set(null);
  }

  async onSaveCoordination(payload: CoordinationManagementFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedManagedCoordination();

      if (selected?.id) {
        await firstValueFrom(
          this.administrationService.updateCoordination(selected.id, payload),
        );
        } else if (this.isChildrenView() && this.selectedParentCoordination()?.id) {
          await firstValueFrom(
            this.administrationService.saveChildCoordination(
              this.selectedParentCoordination()!.id,
              payload,
            ),
          );
        } else {
        await firstValueFrom(
          this.administrationService.saveParentCoordination(payload),
        );
      }

      this.closeCoordinationForm();
      await this.refreshCurrentCoordinations();
    } catch (error) {
      console.error(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  async refreshParentCoordinations(page = this.currentPage()): Promise<void> {
    this.isLoading.set(true);
    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {
      const rows = await firstValueFrom(
        this.administrationService.listParentCoordinationsPaginated(page, size, sortBy, sortDirection, searchTerm),
      );

      // Si la ultima página termina sin registros, recarga la anterior
      if ((page > 0) && (rows.content.length === 0)) {
        await this.refreshParentCoordinations(page - 1);
        return;
      }

      this.managedCoordinations.set(rows.content ?? []);
      this.currentPage.set(rows.page);
      this.totalElements.set(rows.totalElements);
      this.totalPages.set(rows.totalPages);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  async refreshChildCoordinations(page = this.currentPage()): Promise<void> {
    const parent = this.selectedParentCoordination();

    if (!parent?.id) {
        return;
    }

    this.isLoading.set(true);
    const size = this.pageSize();
    const sortBy = this.sortBy();
    const sortDirection = this.sortDirection();
    const searchTerm = this.searchTerm();

    try {
      const rows = await firstValueFrom(
        this.administrationService.listChildCoordinationsPaginated(parent.id, page, size, sortBy, sortDirection, searchTerm),
      );

      // Si la última página queda vacía, regresar a la anterior.
      if (page > 0 && rows.content.length === 0) {
        await this.refreshChildCoordinations(page - 1);
        return;
      }

      this.childCoordinations.set(rows.content ?? []);
      this.currentPage.set(rows.page);
      this.totalElements.set(rows.totalElements);
      this.totalPages.set(rows.totalPages);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  async refreshCurrentCoordinations(): Promise<void> {
    if (this.isChildrenView()) {
      await this.refreshChildCoordinations();
      return;
    }

    await this.refreshParentCoordinations();
  }

  async onPageChange(page: number): Promise<void> {
    if (
      page < 0 ||
      page >= this.totalPages() ||
      page === this.currentPage()
    ) {
      return;
    }

    if (this.isChildrenView()) {
      await this.refreshChildCoordinations(page);
      return;
    }

    await this.refreshParentCoordinations(page);
  }

  async onPageSizeChange(size: number): Promise<void> {
    if (size === this.pageSize()) {
      return;
    }

    this.pageSize.set(size);
    this.currentPage.set(0);

    if (this.isChildrenView()) {
      await this.refreshChildCoordinations(0);
      return;
    }

    await this.refreshParentCoordinations(0);
  }

  async onSortChange(event: DataTableSortEvent): Promise<void> {
    this.sortBy.set(event.columnId);
    this.sortDirection.set(event.direction ?? 'asc');

    if (this.isChildrenView()) {
      await this.refreshChildCoordinations(0);
      return;
    }

    await this.refreshParentCoordinations(0);
  }

  onSearchChange(event: DataTableSearchEvent<CoordinationManagementItem>): void {
    this.currentPage.set(0);
    this.searchSubject.next(event.searchTerm);
    
    if (this.isChildrenView()) {
      this.selectedChildCoordinationIds.set([]);
    } else {
      this.selectedManagedCoordinationIds.set([]);
    }
  }

  onSelectedCoordinationIdsChange(ids: string[]): void {
    if (this.isChildrenView()) {
      this.selectedChildCoordinationIds.set(ids);
      return;
    }

    this.selectedManagedCoordinationIds.set(ids);
  }


  requestDeleteCoordination(coordination: CoordinationManagementItem): void {
    this.selectedManagedCoordination.set(coordination);
    this.coordinationIdsToDelete.set([coordination.id]);
    this.showCoordinationDeleteModal.set(true);
  }

  requestBulkDeleteCoordinations(ids: number[]): void {
    if (!ids.length) {
      return;
    }

    this.selectedManagedCoordination.set(null);
    this.coordinationIdsToDelete.set(ids);
    this.showCoordinationDeleteModal.set(true);
  }

  closeCoordinationDeleteModal(): void {
    this.showCoordinationDeleteModal.set(false);
    this.coordinationIdsToDelete.set([]);
    this.selectedManagedCoordination.set(null);
  }

  async confirmDeleteCoordination(): Promise<void> {
    const ids = this.coordinationIdsToDelete();

    if (!ids.length) {
      return;
    }

    this.isDeleting.set(true);

    try {
      if (ids.length === 1) {
        await firstValueFrom(
          this.administrationService.deleteCoordination(ids[0]),
        );
      } else {
        await firstValueFrom(
          this.administrationService.deleteBulkCoordinations({ ids }),
        );
      }

      if (this.isChildrenView()) {
        this.selectedChildCoordinationIds.set([]);
      } else {
        this.selectedManagedCoordinationIds.set([]);
      }

      this.closeCoordinationDeleteModal();
      await this.refreshCurrentCoordinations();
    } catch (error) {
      console.error(error);
    } finally {
      this.isDeleting.set(false);
    }
  }



  async ngOnInit(): Promise<void> {
    this.breadcrumbTitle.setPageTitle('Coordinaciones');

    this.searchSubject
      .pipe(
        debounceTime(3000),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(async (search) => {
        this.searchTerm.set(search);
        
        if (this.isChildrenView()) {
          await this.refreshChildCoordinations(0);
          return;
        }

        await this.refreshParentCoordinations(0);
      });
    
    await this.loadInitialData();
  }

  async loadInitialData(): Promise<void> {
    this.isLoading.set(true);

    try {
      const [
        catalogs,
        associations,
        peopleCoordinations,
        costCenterAssignments,
        programRestrictions,
        parentCoordinationsPage,
      ] = await Promise.all([
        firstValueFrom(this.administrationService.getCatalogs()),
        firstValueFrom(this.administrationService.listAssociations()),
        firstValueFrom(this.administrationService.listPeopleCoordinations()),
        firstValueFrom(this.administrationService.listCostCenterAssignments()),
        firstValueFrom(this.administrationService.listProgramRestrictions()),
        firstValueFrom(this.administrationService.listParentCoordinationsPaginated(
          this.currentPage(), this.pageSize(), this.sortBy(),this.sortDirection(), this.searchTerm()
        )),
      ]);

      this.coordinations.set(catalogs.coordinaciones ?? []);
      this.programs.set(catalogs.programas ?? []);
      this.costCenters.set(catalogs.centrosCosto ?? []);
      this.people.set(catalogs.personas ?? []);
      this.associations.set(associations ?? []);
      this.peopleCoordinations.set(peopleCoordinations ?? []);
      this.costCenterAssignments.set(costCenterAssignments ?? []);
      this.programRestrictions.set(programRestrictions ?? []);

      this.managedCoordinations.set(parentCoordinationsPage.content ?? []);
      this.currentPage.set(parentCoordinationsPage.page);
      this.totalElements.set(parentCoordinationsPage.totalElements);
      this.totalPages.set(parentCoordinationsPage.totalPages);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  selectTab(tabId: CoordinationAdministrationTabId): void {
    this.selectedTab.set(tabId);
    this.closeForm();

    this.selectedAssociationIds.set([]);
    this.selectedCostCenterAssignmentIds.set([]);
    this.selectedPeopleCoordinationIds.set([]);
    this.selectedProgramRestrictionIds.set([]);
  }

  openCreateForm(): void {
    if (!this.hasCoordinationFilter()) {
      return;
    }

    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.selectedProgramRestriction.set(null);
    this.showForm.set(true);
  }

  openEditForm(association: CoordinationAssociationItem): void {
    this.selectedAssociation.set(association);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.selectedProgramRestriction.set(null);
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.selectedProgramRestriction.set(null);
  }
  

  async onSaveAssociation(payload: CoordinationAssociationFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedAssociation();

      if (selected?.id) {
        await firstValueFrom(this.administrationService.updateAssociation(selected.id, payload));
      } else {
        await firstValueFrom(this.administrationService.saveAssociation(payload));
      }

      this.closeForm();
      await this.refreshAssociations();
    } catch (error) {
      console.error(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  requestDeleteAssociation(association: CoordinationAssociationItem): void {
    this.deleteContext.set('associationCoordinations');
    this.associationToDelete.set(association);
    this.idsToDelete.set([association.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDelete(ids: number[]): void {
    if (!ids.length) {
      return;
    }

    this.deleteContext.set('associationCoordinations');
    this.associationToDelete.set(null);
    this.idsToDelete.set(ids);
    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {
    this.showDeleteModal.set(false);
    this.idsToDelete.set([]);
    this.associationToDelete.set(null);
    this.selectedProgramRestriction.set(null);
  }

  async confirmDelete(): Promise<void> {
    const ids = this.idsToDelete();
    if (!ids.length) {
      return;
    }

    this.isDeleting.set(true);

    try {
      if (ids.length === 1) {
        const id = ids[0];

        switch (this.deleteContext()) {
          case 'people':
            await firstValueFrom(this.administrationService.deletePeopleCoordination(id));
            break;

          case 'costCenters':
            await firstValueFrom(this.administrationService.deleteCostCenterAssignment(id));
            break;

          case 'programRestrictions':
            await firstValueFrom(this.administrationService.deleteProgramRestriction(id));
            break;

          default:
            await firstValueFrom(this.administrationService.deleteAssociation(id));
            break;
        }
      } else {
        switch (this.deleteContext()) {
          case 'people':
            await firstValueFrom(this.administrationService.deleteBulkPeopleCoordinations({ ids }));
            break;

          case 'costCenters':
            await firstValueFrom(this.administrationService.deleteBulkCostCenterAssignments({ ids }));
            break;

          case 'programRestrictions':
            await firstValueFrom(this.administrationService.deleteBulkProgramRestrictions({ ids }));
            break;

          default:
            await firstValueFrom(this.administrationService.deleteBulkAssociations({ ids }));
            break;
        }
      }

      switch (this.deleteContext()) {
        case 'people':
          this.selectedPeopleCoordinationIds.set([]);
          this.closeDeleteModal();
          await Promise.all([
            this.refreshPeopleCoordinations(),
            this.refreshProgramRestrictions(),
          ]);
          break;

        case 'costCenters':
          this.selectedCostCenterAssignmentIds.set([]);
          this.closeDeleteModal();
          await this.refreshCostCenterAssignments();
          break;

        case 'programRestrictions':
          this.selectedProgramRestrictionIds.set([]);
          this.closeDeleteModal();
          await this.refreshProgramRestrictions();
          break;

        default:
          this.selectedAssociationIds.set([]);
          this.closeDeleteModal();
          await Promise.all([
            this.refreshAssociations(),
            this.refreshProgramRestrictions(),
          ]);
          break;
      }
    } catch (error) {
      console.error(error);
    } finally {
      this.isDeleting.set(false);
    }
  }

  async refreshAssociations(): Promise<void> {
    this.isLoading.set(true);

    try {
      const associations = await firstValueFrom(this.administrationService.listAssociations());
      this.associations.set(associations ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  openCreateCostCenterForm(): void {
    if (!this.hasCoordinationFilter()) {
      return;
    }

    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.showForm.set(true);
  }

  openEditCostCenterForm(assignment: CostCenterAssignmentItem): void {
    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(assignment);
    this.selectedPeopleCoordination.set(null);
    this.showForm.set(true);
  }

  async onSaveCostCenterAssignment(payload: CostCenterAssignmentFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedCostCenterAssignment();

      if (selected?.id) {
        await firstValueFrom(
          this.administrationService.updateCostCenterAssignment(selected.id, payload),
        );
      } else {
        await firstValueFrom(
          this.administrationService.saveCostCenterAssignment(payload),
        );
      }

      this.closeForm();
      await this.refreshCostCenterAssignments();
    } catch (error) {
      console.error(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  async refreshCostCenterAssignments(): Promise<void> {
    this.isLoading.set(true);

    try {
      const assignments = await firstValueFrom(
        this.administrationService.listCostCenterAssignments(),
      );

      this.costCenterAssignments.set(assignments ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  requestDeleteCostCenterAssignment(assignment: CostCenterAssignmentItem): void {
    this.deleteContext.set('costCenters');
    this.associationToDelete.set(null);
    this.selectedCostCenterAssignment.set(assignment);
    this.idsToDelete.set([assignment.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDeleteCostCenters(ids: number[]): void {
    if (!ids.length) {
      return;
    }

    this.deleteContext.set('costCenters');
    this.associationToDelete.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.idsToDelete.set(ids);
    this.showDeleteModal.set(true);
  }

  openCreatePeopleForm(): void {
    if (!this.hasCoordinationFilter()) {
     return;
    }
    
    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.showForm.set(true);
  }

  openEditPeopleForm(item: PersonCoordinationItem): void {
    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(item);
    this.showForm.set(true);
  }

  async onSavePeopleCoordination(payload: PersonCoordinationFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedPeopleCoordination();

      if (selected?.id) {
        await firstValueFrom(
          this.administrationService.updatePeopleCoordination(selected.id, payload),
        );
        } else {
          await firstValueFrom(this.administrationService.savePeopleCoordination(payload));
        }

      this.closeForm();
      await this.refreshPeopleCoordinations();
    } catch (error) {
      console.error(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  async refreshPeopleCoordinations(): Promise<void> {
    this.isLoading.set(true);

    try {
      const rows = await firstValueFrom(this.administrationService.listPeopleCoordinations());
      this.peopleCoordinations.set(rows ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  requestDeletePeopleCoordination(item: PersonCoordinationItem): void {
    this.deleteContext.set('people');
    this.associationToDelete.set(null);
    this.selectedPeopleCoordination.set(item);
    this.idsToDelete.set([item.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDeletePeople(ids: number[]): void {
    if (!ids.length) {
      return;
    }

    this.deleteContext.set('people');
    this.associationToDelete.set(null);
    this.selectedPeopleCoordination.set(null);
    this.idsToDelete.set(ids);
    this.showDeleteModal.set(true);
  }

  openCreateProgramRestrictionForm(): void {
    if (!this.hasCoordinationFilter()) {
      return;
    }

    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.selectedProgramRestriction.set(null);
    this.showForm.set(true);
  }

  openEditProgramRestrictionForm(item: ProgramRestrictionItem): void {
    this.selectedAssociation.set(null);
    this.selectedCostCenterAssignment.set(null);
    this.selectedPeopleCoordination.set(null);
    this.selectedProgramRestriction.set(item);
    this.showForm.set(true);
  }

  async onSaveProgramRestriction(payload: ProgramRestrictionFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedProgramRestriction();

      if (selected?.id) {
        await firstValueFrom(
          this.administrationService.updateProgramRestriction(selected.id, payload),
        );
      } else {
        await firstValueFrom(
          this.administrationService.saveProgramRestriction(payload),
        );
      }

      this.closeForm();
      await this.refreshProgramRestrictions();
    } catch (error) {
      console.error(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  async refreshProgramRestrictions(): Promise<void> {
    this.isLoading.set(true);

    try {
      const rows = await firstValueFrom(
        this.administrationService.listProgramRestrictions(),
      );
      this.programRestrictions.set(rows ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  requestDeleteProgramRestriction(item: ProgramRestrictionItem): void {
    this.deleteContext.set('programRestrictions');
    this.associationToDelete.set(null);
    this.selectedProgramRestriction.set(item);
    this.idsToDelete.set([item.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDeleteProgramRestrictions(ids: number[]): void {
    if (!ids.length) {
      return;
    }

    this.deleteContext.set('programRestrictions');
    this.associationToDelete.set(null);
    this.selectedProgramRestriction.set(null);
    this.idsToDelete.set(ids);
    this.showDeleteModal.set(true);
  }
}