import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { UniversityPeriodItem } from '../preload-call/model/preload-call.model';
import {
  CoordinationItem,
  CoordinationPreloadCallApi,
} from '../professor-preload/model/coordination.model';
import { LinkageTypeWithProfessorsItem } from '../professor-preload/model/linkage-type.model';
import {
  BulkChangeProfessorLoadStateRequest,
  ChangeProfessorLoadStateRequest,
  ProfessorLoadState,
} from '../professor-preload/model/professor-load.model';
import { ProfessorLoadSummary } from '../dean-verification/model/professor-load-summary.model';
import { CoordinationViewApi } from './coordination-view.api';

/**
 * Contrato HTTP compartido por las vistas de verificación de carga docente
 * (Decano, Viceacadémica, Talento Humano, etc.).
 * Cada feature provee su servicio asociado al endpoint de su perfil.
 */
export interface VerificationApi extends CoordinationViewApi {
  getActivePreloadCall(
    idPeriodoUniversidad: number,
  ): Observable<CoordinationPreloadCallApi[]>;

  getUniversityPeriod(): Observable<UniversityPeriodItem[]>;

  getCoordinations(
    idPeriodoUniversidad: number,
    idConvocatoria: number,
  ): Observable<CoordinationItem[]>;

  listLinkageTypesWithProfessors(
    idConvocatoria: number,
    idCoordinacion?: number,
  ): Observable<LinkageTypeWithProfessorsItem[]>;

  getProfessorLoadSummary(
    idCargaDocente: number,
  ): Observable<ProfessorLoadSummary>;

  listNextLoadStates(idEstado: number): Observable<ProfessorLoadState[]>;

  changeProfessorLoadState(
    request: ChangeProfessorLoadStateRequest,
  ): Observable<void>;

  changeProfessorLoadStateBulk?(
    request: BulkChangeProfessorLoadStateRequest,
  ): Observable<void>;
}

export const VERIFICATION_API = new InjectionToken<VerificationApi>(
  'VERIFICATION_API',
);
