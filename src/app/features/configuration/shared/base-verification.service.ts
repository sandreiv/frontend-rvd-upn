import { inject } from '@angular/core';
import { map, Observable } from 'rxjs';
import { WebRequestService } from '../../../core/service/web-request-service';
import { UniversityPeriodItem } from '../preload-call/model/preload-call.model';
import {
  CoordinationApiItem,
  CoordinationItem,
  CoordinationPreloadCallApi,
  normalizeCoordinationItem,
} from '../professor-preload/model/coordination.model';
import { CoordinationLoadTotal } from '../professor-preload/model/coordination-load-total.model';
import {
  LinkageTypeWithProfessorsItem,
  LinkageTypeWithProfessorsListResponse,
} from '../professor-preload/model/linkage-type.model';
import {
  BulkChangeProfessorLoadStateRequest,
  ChangeProfessorLoadStateRequest,
  ProfessorLoadState,
} from '../professor-preload/model/professor-load.model';
import { ProfessorLoadSummary } from '../dean-verification/model/professor-load-summary.model';
import { VerificationApi } from './verification-api.token';

export abstract class BaseVerificationService implements VerificationApi {
  protected readonly webRequestService = inject(WebRequestService);
  protected abstract readonly endpoint: string;

  getActivePreloadCall(
    idPeriodoUniversidad: number,
  ): Observable<CoordinationPreloadCallApi[]> {
    return this.webRequestService.get<CoordinationPreloadCallApi[]>(
      `${this.endpoint}/list-active-calls`,
      { idPeriodoUniversidad },
    );
  }

  getUniversityPeriod(): Observable<UniversityPeriodItem[]> {
    return this.webRequestService.get<UniversityPeriodItem[]>(
      `${this.endpoint}/list-university-period`,
    );
  }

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

  getCoordinationLoadTotal(
    idCoordinacion: number,
    idConvocatoria: number,
  ): Observable<CoordinationLoadTotal> {
    return this.webRequestService.get<CoordinationLoadTotal>(
      `${this.endpoint}/total-coordination`,
      { idCoordinacion, idConvocatoria },
    );
  }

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

  getProfessorLoadSummary(
    idCargaDocente: number,
  ): Observable<ProfessorLoadSummary> {
    return this.webRequestService.get<ProfessorLoadSummary>(
      `${this.endpoint}/professor-load-summary`,
      { idCargaDocente },
    );
  }

  listNextLoadStates(idEstado: number): Observable<ProfessorLoadState[]> {
    return this.webRequestService.get<ProfessorLoadState[]>(
      `${this.endpoint}/next-states`,
      { idEstado },
    );
  }

  changeProfessorLoadState(
    request: ChangeProfessorLoadStateRequest,
  ): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/change-professor-load-state`,
      request,
    );
  }

  changeProfessorLoadStateBulk(
    request: BulkChangeProfessorLoadStateRequest,
  ): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/change-professor-load-state-bulk`,
      request,
    );
  }
}
