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

import {
  FormControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { Button } from '../../../../../shared/ui/button/button';

import { Icon } from '../../../../../shared/ui/icon/icon';

import { Label } from '../../../../../shared/components/form/label/label';

import {
  Option,
  Select,
} from '../../../../../shared/components/form/select/select';

import {
  ProfileItem,
  ProfileStatesFormData,
  ProfilePermissionItem,
} from '../../model/profiles.model';

import { StateItem } from '../../../states/model/states.model';

@Component({
  selector: 'app-profile-states-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    Label,
    Select,
    Icon,
  ],
  templateUrl: './profile-states-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileStatesForm implements OnChanges {

  /**
   * Perfil seleccionado.
   */
  profile = input.required<ProfileItem>();

  /**
   * Catálogo general de estados.
   */
  states = input<StateItem[]>([]);

  /**
   * Estados previamente asociados.
   */
  initialStates = input<StateItem[]>([]);

  /**
   * Catálogo general de transiciones.
   */
  transitions = input<ProfilePermissionItem[]>([]);

  /**
   * Permisos previamente registrados.
   */
  initialPermissions = input<ProfilePermissionItem[]>([]);

  isSaving = input(false);

  isLoading = input(false);

  canSave = input(false);

  errorMessage = input('');

  @Output() cancel = new EventEmitter<void>();

  @Output() saveStates =
    new EventEmitter<ProfileStatesFormData>();

  /**
   * Control del selector de estados.
   */
  readonly stateControl = new FormControl('', {
    nonNullable: true,
  });

  /**
   * Control del selector de permisos.
   */
  readonly permissionControl = new FormControl('', {
    nonNullable: true,
  });

  /**
   * Estados seleccionados temporalmente.
   */
  readonly selectedStates =
    signal<StateItem[]>([]);

  /**
   * Estado cuyos permisos se están configurando.
   */
  readonly activeStateId =
    signal<number | null>(null);

  /**
   * Permisos seleccionados de todos los estados.
   */
  readonly selectedPermissions =
    signal<ProfilePermissionItem[]>([]);

  /**
   * Estado actualmente seleccionado.
   */
  readonly activeState = computed(() => {

    const id = this.activeStateId();

    return this.selectedStates().find(
      (state) => state.id === id,
    ) ?? null;

  });

  /**
   * Estados disponibles para asociar.
   */
  readonly stateOptions = computed<Option[]>(() => {

    const selectedIds = new Set(
      this.selectedStates().map(
        (state) => state.id,
      ),
    );

    return this.states()

      .filter(
        (state) => !selectedIds.has(state.id),
      )

      .map((state) => ({

        value: String(state.id),

        label: state.nombre,

      }));

  });

  /**
   * Transiciones correspondientes al estado activo.
   */
  readonly activeStateTransitions = computed(() => {

    const stateId = this.activeStateId();

    if (stateId === null) {
      return [];
    }

    return this.transitions().filter(

      (transition) =>
        transition.idEstadoOrigen === stateId,

    );

  });

  /**
   * Permisos seleccionados del estado activo.
   */
  readonly activeStatePermissions = computed(() => {

    const stateId = this.activeStateId();

    if (stateId === null) {
      return [];
    }

    return this.selectedPermissions().filter(

      (permission) =>
        permission.idEstadoOrigen === stateId,

    );

  });

  /**
   * Opciones disponibles para asignar permisos.
   *
   * Excluye las transiciones previamente seleccionadas.
   */
  readonly permissionOptions = computed<Option[]>(() => {

    const selectedIds = new Set(

      this.selectedPermissions().map(
        (permission) =>
          permission.idEstadoSiguiente,
      ),

    );

    return this.activeStateTransitions()

      .filter(
        (transition) =>
          !selectedIds.has(
            transition.idEstadoSiguiente,
          ),
      )

      .map((transition) => ({

        value: String(
          transition.idEstadoSiguiente,
        ),

        label: transition.nombreEstadoDestino,

      }));

  });

  /**
   * Precargar estados y permisos existentes.
   */
  ngOnChanges(changes: SimpleChanges): void {

    if (
      changes['initialStates'] ||
      changes['initialPermissions'] ||
      changes['profile']
    ) {

      const uniqueStates =
        new Map<number, StateItem>();

      for (const state of this.initialStates()) {

        uniqueStates.set(
          state.id,
          state,
        );
      }

      const uniquePermissions =
        new Map<number, ProfilePermissionItem>();

      for (const permission of this.initialPermissions()) {

        if (
          uniqueStates.has(
            permission.idEstadoOrigen,
          )
        ) {

          uniquePermissions.set(

            permission.idEstadoSiguiente,

            permission,

          );
        }
      }

      this.selectedStates.set(
        Array.from(uniqueStates.values()),
      );

      this.selectedPermissions.set(
        Array.from(uniquePermissions.values()),
      );

      this.activeStateId.set(null);

      this.stateControl.setValue('', {
        emitEvent: false,
      });

      this.permissionControl.setValue('', {
        emitEvent: false,
      });

    }
  }

  /**
   * Agregar un estado al perfil.
   */
  onStateSelected(value: string): void {

    if (!this.canInteract()) {
      return;
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {

      this.stateControl.setValue('');

      return;
    }

    const state = this.states().find(
      (item) => item.id === id,
    );

    if (!state) {

      this.stateControl.setValue('');

      return;
    }

    const alreadySelected =
      this.selectedStates().some(
        (item) => item.id === id,
      );

    if (!alreadySelected) {

      this.selectedStates.update(

        (current) => [...current, state],

      );
    }

    this.stateControl.setValue('');
  }

  /**
   * Seleccionar el badge de un estado.
   */
  selectStateForPermissions(id: number): void {

    if (!this.canInteract()) {
      return;
    }

    const exists = this.selectedStates().some(
      (state) => state.id === id,
    );

    if (!exists) {
      return;
    }

    // Si se selecciona nuevamente el mismo badge,
    // cerrar su configuración.

    if (this.activeStateId() === id) {

      this.activeStateId.set(null);

    } else {

      this.activeStateId.set(id);

    }

    this.permissionControl.setValue('', {
      emitEvent: false,
    });
  }

  /**
   * Retirar un estado asociado.
   */
  removeState(id: number): void {

    if (!this.canInteract()) {
      return;
    }

    this.selectedStates.update(

      (current) => current.filter(
        (state) => state.id !== id,
      ),

    );

    // Retirar también los permisos cuyo origen
    // corresponde al estado eliminado.

    this.selectedPermissions.update(

      (current) => current.filter(

        (permission) =>
          permission.idEstadoOrigen !== id,

      ),

    );

    // Cerrar la configuración si se retira
    // el estado actualmente seleccionado.

    if (this.activeStateId() === id) {

      this.activeStateId.set(null);

      this.permissionControl.setValue('', {
        emitEvent: false,
      });

    }
  }

  /**
   * Seleccionar una transición permitida.
   */
  onPermissionSelected(value: string): void {

    if (!this.canInteract()) {
      return;
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {

      this.permissionControl.setValue('');

      return;
    }

    const permission =
      this.activeStateTransitions().find(

        (transition) =>
          transition.idEstadoSiguiente === id,

      );

    if (!permission) {

      this.permissionControl.setValue('');

      return;
    }

    const alreadySelected =
      this.selectedPermissions().some(

        (item) =>
          item.idEstadoSiguiente === id,

      );

    if (!alreadySelected) {

      this.selectedPermissions.update(

        (current) => [...current, permission],

      );
    }

    this.permissionControl.setValue('');
  }

  /**
   * Retirar un permiso.
   */
  removePermission(idEstadoSiguiente: number): void {

    if (!this.canInteract()) {
      return;
    }

    this.selectedPermissions.update(

      (current) => current.filter(

        (permission) =>
          permission.idEstadoSiguiente !==
          idEstadoSiguiente,

      ),

    );
  }

  /**
   * Cantidad de permisos asociados a un estado.
   */
  getPermissionCount(idEstado: number): number {

    return this.selectedPermissions().filter(

      (permission) =>
        permission.idEstadoOrigen === idEstado,

    ).length;

  }

  /**
   * Validar si el usuario puede modificar el formulario.
   */
  private canInteract(): boolean {

    return (
      !this.isSaving() &&
      !this.isLoading() &&
      this.canSave()
    );

  }

  /**
   * Guardar estados y permisos conjuntamente.
   */
  onSubmit(): void {

    if (!this.canInteract()) {
      return;
    }

    const estadosIds = this.selectedStates().map(

      (state) => state.id,

    );

    const estadosSeleccionados = new Set(
      estadosIds,
    );

    const estadosSiguientesIds =
      this.selectedPermissions()

        .filter(

          (permission) =>
            estadosSeleccionados.has(
              permission.idEstadoOrigen,
            ),

        )

        .map(

          (permission) =>
            permission.idEstadoSiguiente,

        );

    const payload: ProfileStatesFormData = {

      estadosIds,

      estadosSiguientesIds,

    };

    this.saveStates.emit(payload);
  }

}