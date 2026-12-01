import { Injectable, inject } from '@angular/core';
import { map, Observable } from 'rxjs';
import { AuthService } from '../../../../core/service/auth-service';
import { WebRequestService } from '../../../../core/service/web-request-service';
import { forNext } from '../../../../core/utils/for-next.function';
import { UniversityPeriodItem } from '../../preload-call/model/preload-call.model';
import {
  CoordinationApiItem,
  CoordinationItem,
  CoordinationPreloadCallApi,
  normalizeCoordinationItem,
} from '../../professor-preload/model/coordination.model';
import { CoordinationLoadTotal } from '../../professor-preload/model/coordination-load-total.model';
import { LinkageTypeItem, LinkageTypeListResponse } from '../../professor-preload/model/linkage-type.model';
import { ProfessorLoadItem } from '../../professor-preload/model/professor-load.model';
import { CoordinationViewApi } from '../../shared/coordination-view.api';

/** Nombre canónico en RVDIES.PERFILES para el flujo de verificación decano. */
const DEAN_PROFILE_NAME = 'Decano';

@Injectable({
  providedIn: 'root',
})
export class DeanVerificationService implements CoordinationViewApi {
  private readonly webRequestService = inject(WebRequestService);
  private readonly authService = inject(AuthService);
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
   * Lista los docentes visibles para el perfil del decano.
   * Envía nombrePerfil (RVDIES.PERFILES) resuelto desde los roles del token.
   */
  listProfessors(
    idTipoVinculacionConvocatoria: number,
  ): Observable<ProfessorLoadItem[]> {
    return this.webRequestService.get<ProfessorLoadItem[]>(
      `${this.endpoint}/list-professors`,
      {
        idTipoVinculacionConvocatoria,
        nombrePerfil: this.resolveNombrePerfil(),
      },
    );
  }

  /**
   * Resuelve el nombre de perfil para PERFILESTADO.
   * Prioriza el rol Decano del token; si no está, usa el primer rol.
   */
  private resolveNombrePerfil(): string {
    const roles = this.authService.getRoles();
    let matched: string | null = null;
    let firstRole: string | null = null;

    forNext(roles, (role) => {
      const trimmed = role?.trim() ?? '';
      if (!trimmed) {
        return;
      }

      if (!firstRole) {
        firstRole = trimmed;
      }

      if (
        !matched &&
        trimmed.toLocaleUpperCase('es-CO') ===
          DEAN_PROFILE_NAME.toLocaleUpperCase('es-CO')
      ) {
        matched = DEAN_PROFILE_NAME;
      }
    });

    return matched ?? firstRole ?? DEAN_PROFILE_NAME;
  }
}
