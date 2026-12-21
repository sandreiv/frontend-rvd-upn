import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BreadcrumbTitle } from '../../../../../core/service/breadcrumb-title';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { Button } from '../../../../../shared/ui/button/button';
import { ProjectForm } from '../../components/project-form/project-form';
import { ProjectTable } from '../../components/project-table/project-table';
import { ProjectPersonForm } from '../../components/project-person-form/project-person-form';
import { ProjectPersonTable } from '../../components/project-person-table/project-person-table';
import { ProjectStudentForm } from '../../components/project-student-form/project-student-form';
import { ProjectStudentTable } from '../../components/project-student-table/project-student-table';
import { ProjectsService } from '../../data/projects.service';
import { ActivityTypesService } from '../../../activity-types/data/activity-types.service';
import {
  Option,
  Select,
} from '../../../../../shared/components/form/select/select';
import {
  CoordinacionSupervisionItem,
  enrichProjectItem,
  formatParticularSubjectLabel,
  formatParticularSubjectProgramLabel,
  ProjectFormData,
  ProjectItem,
  ProjectPersonFormData,
  ProjectPersonItem,
  ProjectStudentFormData,
  ProjectStudentItem,
} from '../../model/projects.model';

type ProjectsView = 'projects' | 'persons';
type ProjectDetailTab = 'teachers' | 'students';
type DeleteTarget = 'project' | 'person' | 'student';

@Component({
  selector: 'app-projects',
  imports: [
    SectionFrame,
    Button,
    ProjectTable,
    ProjectForm,
    ProjectPersonTable,
    ProjectPersonForm,
    ProjectStudentTable,
    ProjectStudentForm,
    NewModal,
    Select,
    Icon,
  ],
  templateUrl: './projects.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Projects implements OnInit, OnDestroy {
  private readonly projectsService = inject(ProjectsService);
  private readonly activityTypesService = inject(ActivityTypesService);
  private readonly breadcrumbTitle = inject(BreadcrumbTitle);

  readonly activeView = signal<ProjectsView>('projects');
  readonly activeTab = signal<ProjectDetailTab>('teachers');
  readonly parentProject = signal<ProjectItem | null>(null);

  readonly isLoadingCoordinations = signal(false);
  readonly supervisionCoordinations = signal<CoordinacionSupervisionItem[]>([]);
  readonly selectedCoordinacionId = signal<number | null>(null);

  readonly hasNoCoordinations = computed(
    () => !this.isLoadingCoordinations() && this.supervisionCoordinations().length === 0,
  );
  readonly hasMultipleCoordinations = computed(() => this.supervisionCoordinations().length > 1);
  readonly currentCoordinacion = computed(
    () => this.supervisionCoordinations().find((c) => c.id === this.selectedCoordinacionId()) ?? null,
  );
  readonly isGestionable = computed(() => this.currentCoordinacion()?.esGestionable ?? true);

  readonly coordinacionSelectOptions = computed<Option[]>(() => {
    return this.supervisionCoordinations().map((c) => ({
      value: String(c.id),
      label: c.nombre,
      group: c.esGestionable ? 'Mi Coordinación a cargo' : 'Coordinaciones en supervisión',
    }));
  });

  readonly selectedCoordinacionValue = computed(() =>
    this.selectedCoordinacionId() != null ? String(this.selectedCoordinacionId()) : '',
  );

  readonly projects = signal<ProjectItem[]>([]);
  readonly persons = signal<ProjectPersonItem[]>([]);
  readonly students = signal<ProjectStudentItem[]>([]);

  readonly selectedProjectIds = signal<string[]>([]);
  readonly selectedPersonIds = signal<string[]>([]);
  readonly selectedStudentIds = signal<string[]>([]);

  readonly selectedProject = signal<ProjectItem | null>(null);
  readonly selectedPerson = signal<ProjectPersonItem | null>(null);
  readonly selectedStudent = signal<ProjectStudentItem | null>(null);

  readonly showForm = signal(false);
  readonly showDeleteModal = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);
  readonly idsToDelete = signal<number[]>([]);
  readonly deleteTarget = signal<DeleteTarget>('project');

  private activityTypeMap = new Map<number, string>();

  readonly isPersonsView = computed(() => this.activeView() === 'persons');
  readonly isSubprojectMode = computed(() => this.parentProject() != null);
  readonly parentParticularSubjectLabel = computed(() =>
    formatParticularSubjectLabel(this.parentProject()?.materiaParticular),
  );
  readonly parentParticularSubjectProgramLabel = computed(() =>
    formatParticularSubjectProgramLabel(this.parentProject()?.materiaParticular),
  );
  readonly parentParticularSubjectTypeLabel = computed(
    () => this.parentProject()?.materiaParticular?.tipoMateriaDescripcion?.trim() || '',
  );

  readonly formTitle = computed(() =>
    this.isSubprojectMode() ? 'Nuevo subproyecto' : 'Nuevo proyecto',
  );

  readonly formEditTitle = computed(() => {
    if (!this.isGestionable()) {
      return this.isSubprojectMode() ? 'Detalle de subproyecto' : 'Detalle de proyecto';
    }
    return this.isSubprojectMode() ? 'Editar subproyecto' : 'Editar proyecto';
  });

  readonly formDescription = computed(() => {
    if (!this.isGestionable()) {
      return 'Consulta la información registrada del proyecto (modo supervisión).';
    }
    return this.isSubprojectMode()
      ? 'Registra un subproyecto asociado al proyecto principal.'
      : 'Registra la información básica del proyecto.';
  });

  readonly deleteModalTitle = computed(() => {
    if (this.deleteTarget() === 'person') {
      return this.idsToDelete().length > 1
        ? 'Eliminar participantes'
        : 'Eliminar participante';
    }
    if (this.deleteTarget() === 'student') {
      return this.idsToDelete().length > 1
        ? 'Eliminar estudiantes'
        : 'Eliminar estudiante';
    }
    const isSubproject = this.selectedProject()?.idProyectoPadre != null;
    const label = isSubproject ? 'subproyecto' : 'proyecto';
    return this.idsToDelete().length > 1
      ? `Eliminar ${label}s`
      : `Eliminar ${label}`;
  });

  readonly deleteModalMessage = computed(() => {
    const count = this.idsToDelete().length;
    if (this.deleteTarget() === 'person') {
      if (count > 1) {
        return `¿Seguro que deseas eliminar los ${count} participantes seleccionados?`;
      }
      return `¿Seguro que deseas eliminar a "${this.selectedPerson()?.nombreCompleto ?? ''}"?`;
    }
    if (this.deleteTarget() === 'student') {
      if (count > 1) {
        return `¿Seguro que deseas eliminar los ${count} estudiantes seleccionados?`;
      }
      return `¿Seguro que deseas eliminar a "${this.selectedStudent()?.nombreCompleto ?? ''}"?`;
    }

    const isSubproject = this.selectedProject()?.idProyectoPadre != null;
    const label = isSubproject ? 'subproyecto' : 'proyecto';
    if (count > 1) {
      return `¿Seguro que deseas eliminar los ${count} registros seleccionados?`;
    }
    return `¿Seguro que deseas eliminar el ${label} "${this.selectedProject()?.nombre ?? ''}"?`;
  });

  readonly deleteModalButtonText = computed(() =>
    this.isDeleting() ? 'Eliminando...' : 'Sí, eliminar',
  );

  async ngOnInit(): Promise<void> {
    this.breadcrumbTitle.setPageTitle('Proyectos');
    this.isLoadingCoordinations.set(true);
    try {
      await this.loadCatalogMaps();
      await this.loadSupervisionCoordinations();
      if (this.supervisionCoordinations().length > 0) {
        await this.refreshProjects();
      } else {
        this.projects.set([]);
      }
    } finally {
      this.isLoadingCoordinations.set(false);
    }
  }

  async loadSupervisionCoordinations(): Promise<void> {
    try {
      const list = await firstValueFrom(this.projectsService.listSupervisionCoordinations());
      this.supervisionCoordinations.set(list ?? []);
      const gestionable = list?.find((c) => c.esGestionable) ?? list?.[0];
      if (gestionable) {
        this.selectedCoordinacionId.set(gestionable.id);
      } else {
        this.selectedCoordinacionId.set(null);
      }
    } catch {
      this.supervisionCoordinations.set([]);
      this.selectedCoordinacionId.set(null);
    }
  }

  async onCoordinacionChange(value: string | number | null): Promise<void> {
    const num = value != null && value !== '' ? Number(value) : null;
    if (this.selectedCoordinacionId() !== num) {
      this.selectedCoordinacionId.set(num);
      await this.refreshProjects();
    }
  }

  ngOnDestroy(): void {
    this.breadcrumbTitle.clearPageTitle();
  }

  backToProjects(): void {
    this.activeView.set('projects');
    this.parentProject.set(null);
    this.persons.set([]);
    this.students.set([]);
    this.selectedPersonIds.set([]);
    this.selectedStudentIds.set([]);
    this.selectedProject.set(null);
    this.selectedPerson.set(null);
    this.selectedStudent.set(null);
    this.showForm.set(false);
  }

  setActiveTab(tab: ProjectDetailTab): void {
    if (this.activeTab() !== tab) {
      this.activeTab.set(tab);
      this.showForm.set(false);
      this.selectedPerson.set(null);
      this.selectedStudent.set(null);
    }
  }

  openCreateProject(): void {
    if (!this.isGestionable()) {
      return;
    }
    this.parentProject.set(null);
    this.selectedProject.set(null);
    this.selectedPerson.set(null);
    this.selectedStudent.set(null);
    this.showForm.set(true);
  }

  openCreateSubproject(parent: ProjectItem): void {
    if (!this.isGestionable()) {
      return;
    }
    this.parentProject.set(parent);
    this.selectedProject.set(null);
    this.selectedPerson.set(null);
    this.selectedStudent.set(null);
    this.showForm.set(true);
  }

  openCreatePerson(): void {
    if (!this.isGestionable()) {
      return;
    }
    this.selectedPerson.set(null);
    this.showForm.set(true);
  }

  openCreateStudent(): void {
    if (!this.isGestionable()) {
      return;
    }
    this.selectedStudent.set(null);
    this.showForm.set(true);
  }

  openEditProject(project: ProjectItem): void {
    this.selectedProject.set(project);
    if (project.idProyectoPadre) {
      const parent = this.projects().find((p) => p.id === project.idProyectoPadre) ?? null;
      this.parentProject.set(parent);
    } else {
      this.parentProject.set(null);
    }
    this.showForm.set(true);
  }

  openEditPerson(person: ProjectPersonItem): void {
    this.selectedPerson.set(person);
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.selectedPerson.set(null);
    this.selectedStudent.set(null);
    if (!this.isPersonsView()) {
      this.selectedProject.set(null);
      this.parentProject.set(null);
    }
  }

  async openPersonsView(project: ProjectItem): Promise<void> {
    this.parentProject.set(project);
    this.activeView.set('persons');
    this.activeTab.set('teachers');
    this.showForm.set(false);
    this.selectedPerson.set(null);
    this.selectedStudent.set(null);
    this.selectedPersonIds.set([]);
    this.selectedStudentIds.set([]);
    await Promise.all([this.refreshPersons(), this.refreshStudents()]);
  }

  async onSaveProject(payload: ProjectFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedProject();
      if (selected?.id) {
        await firstValueFrom(
          this.projectsService.updateProject(selected.id, payload),
        );
      } else {
        await firstValueFrom(this.projectsService.saveProject(payload));
      }

      this.closeForm();
      await this.refreshCurrentList();
    } catch {
      // Manejado globalmente por el interceptor HTTP
    } finally {
      this.isSaving.set(false);
    }
  }

  async onSavePerson(payload: ProjectPersonFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      const selected = this.selectedPerson();
      if (selected?.id) {
        await firstValueFrom(
          this.projectsService.updateProjectPerson(selected.id, payload),
        );
      } else {
        await firstValueFrom(this.projectsService.saveProjectPerson(payload));
      }

      this.closeForm();
      await this.refreshPersons();
      await this.refreshProjects();
    } catch {
      // Manejado globalmente por el interceptor HTTP
    } finally {
      this.isSaving.set(false);
    }
  }

  async onSaveStudent(payload: ProjectStudentFormData): Promise<void> {
    this.isSaving.set(true);

    try {
      await firstValueFrom(this.projectsService.saveProjectStudent(payload));
      this.closeForm();
      await this.refreshStudents();
      await this.refreshProjects();
    } catch {
      // Manejado globalmente por el interceptor HTTP
    } finally {
      this.isSaving.set(false);
    }
  }

  requestDeleteProject(project: ProjectItem): void {
    this.deleteTarget.set('project');
    this.selectedProject.set(project);
    this.idsToDelete.set([project.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDeleteProjects(ids: number[]): void {
    if (!ids.length) {
      return;
    }
    this.deleteTarget.set('project');
    this.selectedProject.set(null);
    this.idsToDelete.set(ids);
    this.showDeleteModal.set(true);
  }

  requestDeletePerson(person: ProjectPersonItem): void {
    this.deleteTarget.set('person');
    this.selectedPerson.set(person);
    this.idsToDelete.set([person.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDeletePersons(ids: number[]): void {
    if (!ids.length) {
      return;
    }
    this.deleteTarget.set('person');
    this.selectedPerson.set(null);
    this.idsToDelete.set(ids);
    this.showDeleteModal.set(true);
  }

  requestDeleteStudent(student: ProjectStudentItem): void {
    this.deleteTarget.set('student');
    this.selectedStudent.set(student);
    this.idsToDelete.set([student.id]);
    this.showDeleteModal.set(true);
  }

  requestBulkDeleteStudents(ids: number[]): void {
    if (!ids.length) {
      return;
    }
    this.deleteTarget.set('student');
    this.selectedStudent.set(null);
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
      if (this.deleteTarget() === 'person') {
        await this.deletePersons(ids);
        await this.refreshPersons();
      } else if (this.deleteTarget() === 'student') {
        await this.deleteStudents(ids);
        await this.refreshStudents();
      } else {
        await this.deleteProjects(ids);
      }

      this.resetDeleteModalState();
      await this.refreshProjects();
    } catch {
      // Manejado globalmente por el interceptor HTTP
    } finally {
      this.isDeleting.set(false);
    }
  }

  onSelectedProjectIdsChange(ids: string[]): void {
    this.selectedProjectIds.set(ids);
  }

  onSelectedPersonIdsChange(ids: string[]): void {
    this.selectedPersonIds.set(ids);
  }

  onSelectedStudentIdsChange(ids: string[]): void {
    this.selectedStudentIds.set(ids);
  }

  async refreshCurrentList(): Promise<void> {
    if (this.isPersonsView()) {
      await Promise.all([this.refreshPersons(), this.refreshStudents()]);
      return;
    }
    await this.refreshProjects();
  }

  async refreshProjects(): Promise<void> {
    try {
      const coorId = this.selectedCoordinacionId();
      const rows = await firstValueFrom(this.projectsService.listAllProjects(coorId));
      this.projects.set(this.enrichProjects(rows ?? []));
    } catch {
      // Manejado globalmente por el interceptor HTTP
    }
  }

  async refreshPersons(): Promise<void> {
    const parent = this.parentProject();
    if (!parent?.id) {
      return;
    }

    try {
      const rows = await firstValueFrom(
        this.projectsService.listProjectPersons(parent.id),
      );
      this.persons.set(this.enrichPersons(rows ?? []));
    } catch {
      // Manejado globalmente por el interceptor HTTP
    }
  }

  async refreshStudents(): Promise<void> {
    const parent = this.parentProject();
    if (!parent?.id) {
      return;
    }

    try {
      const rows = await firstValueFrom(
        this.projectsService.listProjectStudents(parent.id),
      );
      this.students.set(rows ?? []);
    } catch {
      // Manejado globalmente por el interceptor HTTP
    }
  }

  private async deleteProjects(ids: number[]): Promise<void> {
    if (ids.length === 1) {
      await firstValueFrom(this.projectsService.deleteProject(ids[0]));
    } else {
      await firstValueFrom(
        this.projectsService.deleteBulkProjects({ ids }),
      );
    }
    this.selectedProjectIds.set([]);
  }

  private async deletePersons(ids: number[]): Promise<void> {
    if (ids.length === 1) {
      await firstValueFrom(this.projectsService.deleteProjectPerson(ids[0]));
    } else {
      await firstValueFrom(
        this.projectsService.deleteBulkProjectPersons({ ids }),
      );
    }
    this.selectedPersonIds.set([]);
  }

  private async deleteStudents(ids: number[]): Promise<void> {
    if (ids.length === 1) {
      await firstValueFrom(this.projectsService.deleteProjectStudent(ids[0]));
    } else {
      await firstValueFrom(
        this.projectsService.deleteBulkProjectStudents({ ids }),
      );
    }
    this.selectedStudentIds.set([]);
  }

  private async loadCatalogMaps(): Promise<void> {
    try {
      const activityTypes = await firstValueFrom(
        this.activityTypesService.listActivityTypes(),
      );

      this.activityTypeMap = new Map(
        (activityTypes ?? []).map((item) => [item.id, item.nombre]),
      );
    } catch {
      // Manejado globalmente por el interceptor HTTP
    }
  }

  private enrichProjects(rows: ProjectItem[]): ProjectItem[] {
    return rows.map((item) =>
      enrichProjectItem(
        item,
        this.activityTypeMap,
      ),
    );
  }

  private enrichPersons(rows: ProjectPersonItem[]): ProjectPersonItem[] {
    return rows.map((item) => ({
      ...item,
      tipoActividad: {
        id: item.idTipoActividad ?? 0,
        nombre:
          item.tipoActividad?.nombre ||
          (item.idTipoActividad ? this.activityTypeMap.get(item.idTipoActividad) : '') ||
          '',
      },
    }));
  }

  private resetDeleteModalState(): void {
    this.showDeleteModal.set(false);
    this.idsToDelete.set([]);
    this.selectedProject.set(null);
    this.selectedPerson.set(null);
    this.selectedStudent.set(null);
  }
}
