import { Injectable, inject } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { WebRequestService } from '../../../../core/service/web-request-service';
import {
  SearchGeneralPersonParams,
  UniversityPeriodItem,
} from '../../preload-call/model/preload-call.model';
import {
  CoordinationApiItem,
  CoordinationItem,
  CoordinationPreloadCallApi,
  normalizeCoordinationItem,
  ProfessorSearchResult,
  ValuePointsPreload,
} from '../model/coordination.model';
import { AddProfessorPayload } from '../model/add-professor.model';
import {
  ChangeProfessorLoadStateRequest,
  LoadNextState,
  ProfessorLoadItem,
} from '../model/professor-load.model';
import { ActivityRestrictionItem, ActivityTypeNode } from '../model/professor-activities.model';
import {
  PensumItem,
  ProfessorSubjectLoadItem,
  ProgramItem,
  SubjectComponentItem,
  SubjectGroupItem,
  SubjectItem,
  GroupScheduleItem,
  ScheduleValidationResult,
} from '../model/subject-catalog.model';
import {
  DeleteBulkProfessorLoadDetailRequest,
  SaveDetailProfessorPreloadRequest,
} from '../model/professor-activity-save.model';
import { ProfessorLoadDetailItem } from '../model/professor-load-detail.model';
import { ProfessorProjectItem } from '../model/professor-project.model';
import {
  CoordinationCostCenter,
  CoordinationCostCenters,
} from '../model/coordination-cost-centers.model';
import {
  LinkageTypeItem,
  LinkageTypeListResponse,
  LinkageTypeWithProfessorsItem,
  LinkageTypeWithProfessorsListResponse,
} from '../model/linkage-type.model';
import { CoordinationLoadTotal } from '../model/coordination-load-total.model';
import { ContractHours, ContractValue, ContractValueQuery } from '../model/professor-form.config';
import { CoordinationViewApi } from '../../shared/coordination-view.api';

@Injectable({
  providedIn: 'root',
})
export class CoordinationService implements CoordinationViewApi {
  private readonly webRequestService = inject(WebRequestService);
  private readonly endpoint = '/configuration/load';

  /**
   * Obtiene las convocatorias activas del periodo universitario.
   *
   * @param idPeriodoUniversidad Identificador del periodo universitario.
   * @returns Observable con las convocatorias activas del periodo.
   */
  getActivePreloadCall(idPeriodoUniversidad: number): Observable<CoordinationPreloadCallApi[]> {
    return this.webRequestService.get<CoordinationPreloadCallApi[]>(
      `${this.endpoint}/list-active-calls`,
      { idPeriodoUniversidad },
    );
  }

  /**
   * Lista los periodos universitarios disponibles.
   *
   * @returns Observable con los periodos universitarios.
   */
  getUniversityPeriod(): Observable<UniversityPeriodItem[]> {
    return this.webRequestService.get<UniversityPeriodItem[]>(
      `${this.endpoint}/list-university-period`,
    );
  }

  /**
   * Lista las coordinaciones de la persona en un periodo universitario.
   * Si se envía convocatoria, debe pertenecer a ese periodo.
   *
   * @param idPeriodoUniversidad Identificador del periodo universitario.
   * @param idConvocatoria Identificador opcional de la convocatoria.
   * @returns Observable con las coordinaciones encontradas.
   */
  getCoordinations(
    idPeriodoUniversidad: number,
    idConvocatoria?: number | null,
  ): Observable<CoordinationItem[]> {
    const params: Record<string, number> = {
      idPeriodoUniversidad,
    };

    if (idConvocatoria != null) {
      params['idConvocatoria'] = idConvocatoria;
    }

    return this.webRequestService
      .get<CoordinationApiItem[]>(`${this.endpoint}/list`, params)
      .pipe(map((items) => items.map(normalizeCoordinationItem)));
  }

  /**
   * Obtiene el total de la carga de una coordinación en una convocatoria.
   * Incluye docentes, prestaciones, contratos, preasignación y horas por actividad padre.
   *
   * @param idCoordinacion Identificador de la coordinación.
   * @param idConvocatoria Identificador de la convocatoria.
   * @returns Observable con los totales. En cero si no hay cargas vigentes.
   */
  getCoordinationLoadTotal(
    idCoordinacion: number,
    idConvocatoria: number,
  ): Observable<CoordinationLoadTotal> {
    return this.webRequestService.get<CoordinationLoadTotal>(
      `${this.endpoint}/total-coordination`,
      { idCoordinacion, idConvocatoria },
    );
  }

  /**
   * Lista los tipos de vinculación de una convocatoria.
   *
   * @param idConvocatoria Identificador de la convocatoria.
   * @returns Observable con los tipos de vinculación.
   */
  listLinkageTypes(idConvocatoria: number): Observable<LinkageTypeItem[]> {
    return this.webRequestService
      .get<LinkageTypeListResponse>(`${this.endpoint}/list-linkage-types`, {
        idConvocatoria,
      })
      .pipe(map((response) => response.tipoVinculaciones ?? []));
  }

  /**
   * Copia los docentes de once meses desde la convocatoria del primer periodo.
   * Debe terminar antes de listar o agregar docentes. Un 200 también indica
   * que no había nada que copiar.
   *
   * @param idCoordinacion Identificador de la coordinación abierta.
   * @param idConvocatoria Identificador de la convocatoria del segundo periodo.
   */
  inheritOnceMesesProfessors(
    idCoordinacion: number,
    idConvocatoria: number,
  ): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/inherit-once-meses-professors`,
      null,
      { idCoordinacion, idConvocatoria },
    );
  }

  /**
   * Lista tipos de vinculación de la convocatoria con los docentes
   * de la coordinación abierta, incluidos los compartidos con actividades allí.
   *
   * @param idConvocatoria Identificador de la convocatoria.
   * @param idCoordinacion Identificador de la coordinación seleccionada.
   * @returns Observable con los tipos y sus docentes.
   */
  listLinkageTypesWithProfessors(
    idConvocatoria: number,
    idCoordinacion: number,
  ): Observable<LinkageTypeWithProfessorsItem[]> {
    return this.webRequestService
      .get<LinkageTypeWithProfessorsListResponse>(
        `${this.endpoint}/list-linkage-types-with-professors`,
        { idConvocatoria, idCoordinacion },
      )
      .pipe(map((response) => response.tipoVinculaciones ?? []));
  }

  /**
   * Lista los docentes asociados a un tipo de vinculación de la convocatoria.
   *
   * @param idTipoVinculacionConvocatoria Identificador de la vinculación en la convocatoria.
   * @returns Observable con los docentes de esa vinculación.
   */
  listProfessors(idTipoVinculacionConvocatoria: number): Observable<ProfessorLoadItem[]> {
    return this.webRequestService.get<ProfessorLoadItem[]>(`${this.endpoint}/list-professors`, {
      idTipoVinculacionConvocatoria,
    });
  }

  /**
   * Lista el árbol de tipos de actividad. Solo llegan los padres;
   * cada nodo incluye sus descendientes en hijos.
   *
   * @returns Observable con los tipos de actividad activos e inactivos.
   */
  listActivityTypes(idTipoVinculacion: number): Observable<ActivityTypeNode[]> {
    return this.webRequestService.get<ActivityTypeNode[]>(
      `${this.endpoint}/list-activity-types`,
      { idTipoVinculacion }
    );
  }

  /**
   * Lista las actividades que no se muestran para un tipo de vinculación.
   *
   * @param idTipoVinculacion Identificador de RVDIES.TIPOVINCULACION.
   * @returns Observable con las restricciones. Vacío si no hay ninguna.
   */
  listActivityRestrictions(idTipoVinculacion: number): Observable<ActivityRestrictionItem[]> {
    return this.webRequestService.get<ActivityRestrictionItem[]>(
      `${this.endpoint}/list-activity-restrictions`,
      { idTipoVinculacion },
    );
  }

  /**
   * Lista los centros de costo de la coordinación y los de sus programas.
   *
   * @param idCoordinacion Identificador de la coordinación.
   * @returns Observable con la coordinación, sus centros y los programas.
   */
  listCoordinationCostCenters(idCoordinacion: number): Observable<CoordinationCostCenters> {
    return this.webRequestService.get<CoordinationCostCenters>(
      `${this.endpoint}/list-coordination-cost-centers`,
      { idCoordinacion },
    );
  }

  /**
   * Busca centros de costo por descripción o código.
   * Un texto vacío no consulta y devuelve una lista vacía.
   *
   * @param texto Texto escrito en el buscador.
   * @returns Observable con los centros que coinciden.
   */
  listCostCenters(texto: string): Observable<CoordinationCostCenter[]> {
    const value = texto.trim();
    if (!value) {
      return of([]);
    }

    return this.webRequestService.get<CoordinationCostCenter[]>(
      `${this.endpoint}/list-cost-centers`,
      { texto: value },
    );
  }

  /**
   * Lista los programas de la coordinación en una unidad regional y un periodo.
   * La persona sale de la carga docente, no del usuario de la sesión.
   * Si no hay programas, la lista llega vacía.
   *
   * @param idCoordinacion Identificador de la coordinación.
   * @param idUnidadRegional Identificador de la unidad regional.
   * @param idPeriodoUniversidad Identificador del periodo universitario.
   * @param idCargaDocente Identificador de la carga docente cuya persona filtra los programas.
   * @returns Observable con los programas. Vacío si no hay ninguno.
   */
  listPrograms(
    idCoordinacion: number,
    idUnidadRegional: number,
    idPeriodoUniversidad: number,
    idCargaDocente: number,
  ): Observable<ProgramItem[]> {
    return this.webRequestService.get<ProgramItem[]>(`${this.endpoint}/list-program`, {
      idCoordinacion,
      idUnidadRegional,
      idPeriodoUniversidad,
      idCargaDocente,
    });
  }

  /**
   * Lista los pensum de un programa.
   *
   * @param idPrograma Identificador del programa.
   * @returns Observable con los pensum. Vacío si el programa no tiene.
   */
  listPensums(idPrograma: number): Observable<PensumItem[]> {
    return this.webRequestService.get<PensumItem[]>(`${this.endpoint}/list-pensum`, {
      idPrograma,
    });
  }

  /**
   * Lista las materias de un pensum.
   * Incluye las materias compartidas y omite las demás materias particulares.
   *
   * @param idPensum Identificador del pensum.
   * @returns Observable con las materias. Vacío si no queda ninguna.
   */
  listSubjects(idPensum: number): Observable<SubjectItem[]> {
    return this.webRequestService.get<SubjectItem[]>(`${this.endpoint}/list-subject`, {
      idPensum,
    });
  }

  /**
   * Lista las materias de práctica educativa de un pensum.
   * Solo incluye las marcadas como materia particular de ese tipo.
   *
   * @param idPensum Identificador del pensum.
   * @returns Observable con las materias. Vacío si no hay de ese tipo.
   */
  listEducationalPracticeSubject(idPensum: number): Observable<SubjectItem[]> {
    return this.webRequestService.get<SubjectItem[]>(
      `${this.endpoint}/list-educational-practice-subject`,
      { idPensum },
    );
  }

  /**
   * Lista los grupos de una materia en la convocatoria.
   * Incluye el periodo de la convocatoria y sus periodos de extensión.
   *
   * @param idConvocatoria Identificador de la convocatoria.
   * @param codigoMateria Código de la materia.
   * @returns Observable con los grupos. Vacío si no hay ninguno.
   */
  listSubjectGroups(
    idConvocatoria: number,
    codigoMateria: string,
  ): Observable<SubjectGroupItem[]> {
    return this.webRequestService.get<SubjectGroupItem[]>(`${this.endpoint}/list-subject-group`, {
      idConvocatoria,
      codigoMateria,
    });
  }

  /**
   * Lista el horario de clases de un grupo.
   * Cada clase trae el día y los bloques inicial y final.
   *
   * @param idGrupo Identificador del grupo.
   * @returns Observable con las clases. Vacío si el grupo no tiene horario.
   */
  listGroupSchedule(idGrupo: number): Observable<GroupScheduleItem[]> {
    return this.webRequestService.get<GroupScheduleItem[]>(
      `${this.endpoint}/list-group-schedule`,
      { idGrupo },
    );
  }

  checkScheduleConflict(idCargaDocente: number, idGrupo: number, idsClaseSemanal?: number[]): Observable<ScheduleValidationResult> {
    const params: Record<string, string | number> = {
      idCargaDocente,
      idGrupo
    };

    if (idsClaseSemanal && idsClaseSemanal.length > 0) {
      params['idsClaseSemanal'] = idsClaseSemanal.join(',');
    }

    return this.webRequestService.get<ScheduleValidationResult>(
      `${this.endpoint}/check-schedule-conflict`,
      params,
    );
  }

  /**
   * Lista los componentes de una materia electiva.
   * El código debe existir en el banco de materias.
   *
   * @param codigoMateria Código de la materia electiva.
   * @returns Observable con los componentes. Vacío si el banco no tiene.
   */
  listSubjectComponents(codigoMateria: string): Observable<SubjectComponentItem[]> {
    return this.webRequestService.get<SubjectComponentItem[]>(
      `${this.endpoint}/list-subject-components`,
      { codigoMateria },
    );
  }



  /**
   * Busca docentes por documento o nombre en un año de vigencia.
   * El año es obligatorio para calcular valor del punto y asignación salarial.
   *
   * @param params Criterios de documento o nombre.
   * @param anio Año de la vigencia de puntos.
   * @returns Observable con los docentes, su categoría, puntos, valor del punto y asignación salarial.
   */
  searchProfesor(
    params: SearchGeneralPersonParams,
    anio: number,
  ): Observable<ProfessorSearchResult[]> {
    return this.webRequestService.get<ProfessorSearchResult[]>(
      `${this.endpoint}/search-professor`,
      this.buildProfessorSearchQuery(params, anio),
    );
  }

  /**
   * Busca docentes de carrera o planta por documento o nombre.
   * Solo incluye personas con escalafón y vínculo laboral vigente.
   *
   * @param params Criterios de documento o nombre.
   * @param anio Año de la vigencia de puntos.
   * @returns Observable con los docentes de planta, su categoría, puntos, valor del punto y asignación salarial.
   */
  searchCareerProfessor(
    params: SearchGeneralPersonParams,
    anio: number,
  ): Observable<ProfessorSearchResult[]> {
    return this.webRequestService.get<ProfessorSearchResult[]>(
      `${this.endpoint}/search-career-professor`,
      this.buildProfessorSearchQuery(params, anio),
    );
  }

  /**
   * Agrega un docente a la carga de la coordinación.
   * El estado, la vigencia y la auditoría los completa el backend.
   *
   * @param payload Datos del docente y de la vinculación.
   * @returns Observable vacío cuando el registro se guarda.
   */
  addProfessor(payload: AddProfessorPayload): Observable<void> {
    return this.webRequestService.post<void>(`${this.endpoint}/add-professor`, payload);
  }

  /**
   * Obtiene el mínimo y el máximo de horas del tipo de vinculación.
   * El mínimo puede venir vacío.
   *
   * @param idTipoVinculacion Identificador del tipo de vinculación.
   * @returns Observable con el mínimo y el máximo guardados.
   */
  getContractHours(idTipoVinculacion: number): Observable<ContractHours> {
    return this.webRequestService.get<ContractHours>(`${this.endpoint}/contract-hours`, {
      idTipoVinculacion,
    });
  }

  /**
   * Calcula valor del contrato, prestaciones y total según la forma de pago
   * del tipo de vinculación.
   *
   * @param query Datos que exige la fórmula. Las claves ausentes no se envían.
   * @returns Observable con el valor calculado.
   */
  calculateContractValue(query: ContractValueQuery): Observable<ContractValue> {
    const params: Record<string, string | number> = {
      idTipoVinculacion: query.idTipoVinculacion,
      fechaInicio: query.fechaInicio,
      fechaFin: query.fechaFin,
    };

    this.appendQueryNumber(params, 'asignacionSalarial', query.asignacionSalarial);
    this.appendQueryNumber(params, 'valorPunto', query.valorPunto);
    this.appendQueryNumber(params, 'horasSemanales', query.horasSemanales);
    this.appendQueryNumber(params, 'semanas', query.semanas);
    this.appendQueryNumber(params, 'valorHora', query.valorHora);

    if (query.puntos?.trim()) {
      params['puntos'] = query.puntos.trim();
    }

    return this.webRequestService.get<ContractValue>(`${this.endpoint}/contract-value`, params);
  }

  private buildProfessorSearchQuery(
    params: SearchGeneralPersonParams,
    anio: number,
  ): Record<string, string | number> {
    const query: Record<string, string | number> = { anio };
    const documento = params.documento?.trim();
    const nombre = params.nombre?.trim();

    if (documento) {
      query['documento'] = documento;
    }
    if (nombre) {
      query['nombre'] = nombre;
    }

    return query;
  }

  private appendQueryNumber(
    params: Record<string, string | number>,
    key: string,
    value: number | undefined,
  ): void {
    if (value == null || Number.isNaN(value)) {
      return;
    }

    params[key] = value;
  }

  /**
   * Lista los detalles de carga ya guardados de un docente.
   * Si la carga no tiene detalles, la lista llega vacía.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable con los detalles de esa carga.
   */
  listDetailProfessorLoad(idCargaDocente: number): Observable<ProfessorLoadDetailItem[]> {
    return this.webRequestService.get<ProfessorLoadDetailItem[]>(
      `${this.endpoint}/list-detail-professor-load`,
      { idCargaDocente },
    );
  }

  /**
   * Lista las materias ya guardadas en la carga, con su programa y su grupo.
   * Si la materia está en varios grupos, llega una fila por grupo.
   * Si el detalle no tiene grupo, grupo viene nulo.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable con las materias. Vacío si no hay ninguna con programa.
   */
  listProfessorSubjects(idCargaDocente: number): Observable<ProfessorSubjectLoadItem[]> {
    return this.webRequestService.get<ProfessorSubjectLoadItem[]>(
      `${this.endpoint}/list-professor-subjects`,
      { idCargaDocente },
    );
  }

  /**
   * Lista los proyectos de la persona de una carga docente.
   * Si la persona no tiene proyectos, la lista llega vacía.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable con los proyectos de esa persona.
   */
  listProfessorProjects(idCargaDocente: number): Observable<ProfessorProjectItem[]> {
    return this.webRequestService.get<ProfessorProjectItem[]>(
      `${this.endpoint}/list-professor-projects`,
      { idCargaDocente },
    );
  }

  /**
   * Elimina una carga docente y todos sus detalles.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @param idCoordinacion Identificador opcional de la coordinación para validar pertenencia.
   * @returns Observable sin contenido cuando la eliminación finaliza.
   */
  deleteProfessorLoad(
    idCargaDocente: number,
    idCoordinacion?: number,
  ): Observable<void> {
    const params: Record<string, string | number> = { idCargaDocente };
    if (idCoordinacion != null) {
      params['idCoordinacion'] = idCoordinacion;
    }
    return this.webRequestService.delete<void>(
      `${this.endpoint}/delete-professor-load`,
      params,
    );
  }

  /**
   * Desvincula un docente compartido eliminando las actividades de la coordinación.
   * La carga docente en su coordinación de origen permanece intacta.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @param idCoordinacion Identificador de la coordinación actual.
   * @returns Observable sin contenido cuando la desvinculación finaliza.
   */
  unlinkSharedProfessor(
    idCargaDocente: number,
    idCoordinacion: number,
  ): Observable<void> {
    return this.webRequestService.delete<void>(
      `${this.endpoint}/unlink-shared-professor`,
      { idCargaDocente, idCoordinacion },
    );
  }

  /**
   * Elimina un detalle de carga docente.
   * Los demás detalles de la carga permanecen.
   *
   * @param idDetalleCargaDocente Identificador del detalle.
   * @returns Observable sin contenido cuando la eliminación finaliza.
   */
  deleteDetailProfessorLoad(idDetalleCargaDocente: number): Observable<void> {
    return this.webRequestService.delete<void>(
      `${this.endpoint}/delete-detail-professor-load`,
      { idDetalleCargaDocente },
    );
  }

  /**
   * Elimina varios detalles de carga docente.
   * Un identificador repetido se elimina una sola vez.
   *
   * @param request Identificadores de los detalles a eliminar.
   * @returns Observable sin contenido cuando la eliminación finaliza.
   */
  deleteDetailProfessorLoadBulk(request: DeleteBulkProfessorLoadDetailRequest): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/delete-detail-professor-load-bulk`,
      request,
    );
  }

  /**
   * Guarda la distribución de actividades de un docente.
   *
   * @param request Distribución de actividades de la precarga docente.
   * @returns Observable sin contenido cuando el guardado finaliza correctamente.
   */
  saveActivityDistribution(request: SaveDetailProfessorPreloadRequest): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/save-detail-professor-load`,
      request,
    );
  }

  /**
   * Lista los estados siguientes del estado actual de la carga.
   * El backend usa el perfil Director de la persona autenticada.
   * Cada estado trae id, nombre, descripción, tipo, orden y sus destinos.
   * Si no hay transiciones, o la persona no tiene ese perfil, la lista llega vacía.
   *
   * @param idEstado Identificador del estado actual de la carga.
   * @returns Observable con los estados siguientes.
   */
  listNextLoadStates(idEstado: number): Observable<LoadNextState[]> {
    return this.webRequestService.get<LoadNextState[]>(
      `${this.endpoint}/next-states`,
      { idEstado },
    );
  }

  /**
   * Cambia el estado de una carga docente.
   * El estado enviado debe ser el que la pantalla está viendo.
   *
   * @param request Carga, estado actual y destino elegido.
   * @returns Observable sin contenido cuando el cambio finaliza.
   */
  changeProfessorLoadState(request: ChangeProfessorLoadStateRequest): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/change-professor-load-state`,
      request,
    );
  }
}
