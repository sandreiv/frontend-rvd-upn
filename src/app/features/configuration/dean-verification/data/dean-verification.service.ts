import { Injectable, inject } from '@angular/core';
import { map, Observable } from 'rxjs';
import { WebRequestService } from '../../../../core/service/web-request-service';
import { UniversityPeriodItem } from '../../preload-call/model/preload-call.model';
import {
  CoordinationApiItem,
  CoordinationItem,
  CoordinationPreloadCallApi,
  normalizeCoordinationItem,
} from '../../professor-preload/model/coordination.model';
import { CoordinationLoadTotal } from '../../professor-preload/model/coordination-load-total.model';
import {
  LinkageTypeWithProfessorsItem,
  LinkageTypeWithProfessorsListResponse,
} from '../../professor-preload/model/linkage-type.model';
import {
  ChangeProfessorLoadStateRequest,
  ProfessorLoadState,
} from '../../professor-preload/model/professor-load.model';
import { VerificationApi } from '../../shared/verification-api.token';
import { ProfessorLoadSummary } from '../model/professor-load-summary.model';

@Injectable({
  providedIn: 'root',
})
export class DeanVerificationService implements VerificationApi {
  private readonly webRequestService = inject(WebRequestService);
  private readonly endpoint = '/configuration/dean';

  /**
   * Obtiene las convocatorias activas del periodo universitario.
   */
  getActivePreloadCall(
    idPeriodoUniversidad: number,
  ): Observable<CoordinationPreloadCallApi[]> {
    return this.webRequestService.get<CoordinationPreloadCallApi[]>(
      `${this.endpoint}/list-active-calls`,
      { idPeriodoUniversidad },
    );
  }

  /**
   * Lista los periodos universitarios disponibles.
   */
  getUniversityPeriod(): Observable<UniversityPeriodItem[]> {
    return this.webRequestService.get<UniversityPeriodItem[]>(
      `${this.endpoint}/list-university-period`,
    );
  }

  /**
   * Lista las coordinaciones hijas del decano para periodo y convocatoria.
   */
  getCoordinations(
    idPeriodoUniversidad: number,
    idConvocatoria: number,
  ): Observable<CoordinationItem[]> {
    return this.webRequestService
      .get<CoordinationApiItem[]>(`${this.endpoint}/list`, {
        idPeriodoUniversidad,
        idConvocatoria,
      })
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
   * Lista tipos de vinculación de la convocatoria con sus docentes del perfil Decano.
   * El backend filtra por PERFILESTADO y evita el N+1 de tipos más docentes.
   *
   * @param idConvocatoria Identificador de la convocatoria.
   * @returns Observable con los tipos y sus docentes. Lista vacía si el perfil no tiene estados.
   */
  listLinkageTypesWithProfessors(
    idConvocatoria: number,
    idCoordinacion?: number,
  ): Observable<LinkageTypeWithProfessorsItem[]> {
    const params =
      idCoordinacion != null
        ? { idConvocatoria, idCoordinacion }
        : { idConvocatoria };

    return this.webRequestService
      .get<LinkageTypeWithProfessorsListResponse>(
        `${this.endpoint}/list-linkage-types-with-professors`,
        params,
      )
      .pipe(map((response) => response.tipoVinculaciones ?? []));
  }

  /**
   * Obtiene el resumen de una carga docente visible para el decano.
   * Incluye contratación, horas por actividad y centros de costo.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable con el resumen. 404 si no existe y 403 si no es del decano.
   */
  getProfessorLoadSummary(idCargaDocente: number): Observable<ProfessorLoadSummary> {
    return this.webRequestService.get<ProfessorLoadSummary>(
      `${this.endpoint}/professor-load-summary`,
      { idCargaDocente },
    );
  }

  /**
   * Lista los estados siguientes del estado actual de la carga.
   * El backend usa el perfil Decano y la persona autenticada.
   * Si no hay transiciones, o la persona no tiene ese perfil, la lista llega vacía.
   *
   * @param idEstado Identificador del estado actual de la carga.
   * @returns Observable con los estados siguientes.
   */
  listNextLoadStates(idEstado: number): Observable<ProfessorLoadState[]> {
    return this.webRequestService.get<ProfessorLoadState[]>(
      `${this.endpoint}/next-states`,
      { idEstado },
    );
  }

  /**
   * Cambia el estado de una carga docente visible para el decano.
   * El estado enviado debe ser el que la pantalla está viendo.
   * comentario es opcional y se guarda en el historial.
   *
   * @param request Carga, estado actual y destino elegido.
   * @returns Observable sin contenido cuando el cambio finaliza.
   */
  changeProfessorLoadState(
    request: ChangeProfessorLoadStateRequest,
  ): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/change-professor-load-state`,
      request,
    );
  }
}
