import {
  inject,
  Injectable,
} from '@angular/core';
import { Observable } from 'rxjs';
import { WebRequestService } from '../../../../core/service/web-request-service';
import {
  CatalogoOpcion,
  DeleteBulkRestriccionesRequest,
  RestriccionActividadFormData,
  RestriccionActividadItem,
} from '../model/restricciones-actividades.model';
import { PageResponse } from '../../../../shared/model/page-response.model';

@Injectable({
  providedIn: 'root',
})
export class RestriccionesActividadesService {
  private readonly webRequestService =
    inject(WebRequestService);

  private readonly endpoint =
    '/configuration/administration/basic-tables/restricciones-actividades';

  /**
   * Lista las restricciones de actividades registradas.
   *
   * @returns Observable con los registros de RVDIES.RESTRICCIONACTIVIDADES.
   */
  list(): Observable<RestriccionActividadItem[]> {
    return this.webRequestService.get<RestriccionActividadItem[]>(
      `${this.endpoint}/list`,
    );
  }

  /**
   * Lista las restricciones de actividades registradas mediante paginación.
   *
   * @param page Número de página
   * @param size Cantidad de registros por página
   * @returns Observable con los registros de RVDIES.RESTRICCIONACTIVIDADES.
   */
  listPaginated(page: number, size: number, sortBy: string, sortDirection: 'asc'|'desc', searchTerm: string): Observable<PageResponse<RestriccionActividadItem>> {
    return this.webRequestService.get<PageResponse<RestriccionActividadItem>>(
      `${this.endpoint}/list-paginated`, { page, size, sortBy, sortDirection: sortDirection.toUpperCase(), searchTerm },
    );
  }

  /**
   * Catálogo de tipos de vinculación (RVDIES.TIPOVINCULACION).
   *
   * @returns Observable con las opciones del select.
   */
  tiposVinculacion(): Observable<CatalogoOpcion[]> {
    return this.webRequestService.get<CatalogoOpcion[]>(
      `${this.endpoint}/catalogs/tipos-vinculacion`,
    );
  }

  /**
   * Catálogo de actividades de primer nivel (RVDIES.TIPOACTIVIDADES sin
   * TIAC_IDPADRE). Sólo estas actividades se pueden restringir: al ocultar una
   * actividad con hijos desaparecería todo su subárbol.
   *
   * @returns Observable con las opciones del select.
   */
  actividadesPrimerNivel(): Observable<CatalogoOpcion[]> {
    return this.webRequestService.get<CatalogoOpcion[]>(
      `${this.endpoint}/catalogs/actividades-primer-nivel`,
    );
  }

  /**
   * Registra una nueva restricción de actividad.
   *
   * @param payload Información del registro a crear.
   * @returns Observable sin contenido cuando el registro finaliza correctamente.
   */
  save(payload: RestriccionActividadFormData): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/save`,
      payload,
    );
  }

  /**
   * Actualiza una restricción de actividad existente.
   *
   * @param id Identificador del registro.
   * @param payload Información actualizada.
   * @returns Observable sin contenido cuando la actualización finaliza correctamente.
   */
  update(
    id: number,
    payload: RestriccionActividadFormData,
  ): Observable<void> {
    return this.webRequestService.put<void>(
      `${this.endpoint}/update/${id}`,
      payload,
    );
  }

  /**
   * Elimina una restricción de actividad por su identificador.
   *
   * @param id Identificador del registro.
   * @returns Observable sin contenido cuando la eliminación finaliza correctamente.
   */
  delete(id: number): Observable<void> {
    return this.webRequestService.delete<void>(
      `${this.endpoint}/delete/${id}`,
    );
  }

  /**
   * Elimina varios registros en una sola operación.
   *
   * @param payload Identificadores a eliminar.
   * @returns Observable sin contenido cuando la eliminación masiva finaliza correctamente.
   */
  deleteBulk(
    payload: DeleteBulkRestriccionesRequest,
  ): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/delete-bulk`,
      payload,
    );
  }
}
