import { inject, Injectable } from '@angular/core';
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
  BulkChangeProfessorLoadStateRequest,
  ChangeProfessorLoadStateRequest,
  ProfessorLoadState,
} from '../../professor-preload/model/professor-load.model';
import { ProfessorLoadSummary } from '../../dean-verification/model/professor-load-summary.model';
import { VerificationApi } from '../../shared/verification-api.token';

@Injectable({
  providedIn: 'root',
})
export class ViceacadVerificationService implements VerificationApi {
  private readonly webRequestService = inject(WebRequestService);
  private readonly endpoint = '/configuration/viceacad';

  /**
   * Obtiene las convocatorias activas del periodo universitario.
   */
  getActivePreloadCall(idPeriodoUniversidad: number): Observable<CoordinationPreloadCallApi[]> {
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
   * Lista las coordinaciones disponibles para verificación viceacadémica.
   */
  getCoordinations(idPeriodoUniversidad: number, idConvocatoria: number): Observable<CoordinationItem[]> {
    return this.webRequestService
      .get<CoordinationApiItem[]>(`${this.endpoint}/list`, {
        idPeriodoUniversidad,
        idConvocatoria,
      })
      .pipe(map((items) => items.map(normalizeCoordinationItem)));
  }

  /**
   * Obtiene el total de la carga de una coordinación en una convocatoria.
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
   * Lista tipos de vinculación de la convocatoria con sus docentes del perfil Viceacadémica,
   * filtrados directamente por coordinación en el backend cuando se indica.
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
   * Obtiene el resumen de una carga docente visible para Viceacadémica.
   */
  getProfessorLoadSummary(idCargaDocente: number): Observable<ProfessorLoadSummary> {
    return this.webRequestService.get<ProfessorLoadSummary>(
      `${this.endpoint}/professor-load-summary`,
      { idCargaDocente },
    );
  }

  /**
   * Lista los estados siguientes configurados para el perfil Viceacadémica.
   */
  listNextLoadStates(idEstado: number): Observable<ProfessorLoadState[]> {
    return this.webRequestService.get<ProfessorLoadState[]>(`${this.endpoint}/next-states`, {
      idEstado,
    });
  }

  /**
   * Cambia el estado de una carga docente visible para Viceacadémica.
   */
  changeProfessorLoadState(request: ChangeProfessorLoadStateRequest): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/change-professor-load-state`,
      request,
    );
  }

  /**
   * Cambia el estado de múltiples cargas docentes en una sola transacción atómica.
   */
  changeProfessorLoadStateBulk(request: BulkChangeProfessorLoadStateRequest): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/change-professor-load-state-bulk`,
      request,
    );
  }
}
