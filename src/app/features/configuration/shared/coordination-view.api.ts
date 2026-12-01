import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { CoordinationLoadTotal } from '../professor-preload/model/coordination-load-total.model';
import { ProfessorLoadItem } from '../professor-preload/model/professor-load.model';

/**
 * Contrato HTTP compartido por la vista de detalle de coordinación
 * (totales y listado de docentes). Cada feature provee su servicio
 * con el endpoint correspondiente (load, dean, etc.).
 */
export interface CoordinationViewApi {
  getCoordinationLoadTotal(
    idCoordinacion: number,
    idConvocatoria: number,
  ): Observable<CoordinationLoadTotal>;

  listProfessors(
    idTipoVinculacionConvocatoria: number,
  ): Observable<ProfessorLoadItem[]>;
}

export const COORDINATION_VIEW_API = new InjectionToken<CoordinationViewApi>(
  'COORDINATION_VIEW_API',
);
