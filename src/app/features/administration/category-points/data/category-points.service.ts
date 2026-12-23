import { inject, Injectable } from "@angular/core";
import { WebRequestService } from "../../../../core/service/web-request-service";
import { Observable } from "rxjs";
import { CategoryPointsCatalogs, CategoryPointsFormData, CategoryPointsItem, DeleteBulkCategoryPointsRequest } from "../model/category-points.model";
import { PageResponse } from "../../../../shared/model/page-response.model";

@Injectable({
  providedIn: 'root',
})
export class CategoryPointsService {
  private readonly webRequestService = inject(WebRequestService);

  private readonly endpoint = '/configuration/administration/category-points';

  /**
   * Obtiene los catálogos requeridos para administrar puntos por categoría.
   * 
   * @returns Observable con los catálogos disponibles.
   */
  getCatalogs(): Observable<CategoryPointsCatalogs> {
    return this.webRequestService.get<CategoryPointsCatalogs>(
      `${this.endpoint}/catalogs`,
    );
  }
  
  /**
   * Lista los puntos por categoría configurados en el sistema.
   * 
   * @returns Observable con los puntos por categoría registrados.
   */
  list(): Observable<CategoryPointsItem[]> {
    return this.webRequestService.get<CategoryPointsItem[]>(
      `${this.endpoint}/list`,
    );
  }

  /**
   * Lista los puntos por categoría configurados en el sistema mediante paginación.
   * 
   * @param page Número de página
   * @param size Cantidad de registros por página
   * @returns Observable con los puntos por categoría registrados.
   */
  listPaginated(page: number, size: number, sortBy: string, sortDirection: 'asc'|'desc', searchTerm: string): Observable<PageResponse<CategoryPointsItem>> {
    return this.webRequestService.get<PageResponse<CategoryPointsItem>>(
      `${this.endpoint}/list-paginated`, { page, size, sortBy, sortDirection: sortDirection.toUpperCase(), searchTerm },
    );
  }

  /**
   * Registra un nuevo punto por categoría.
   * 
   * @param paylaod Información del punto por categoría a registrar.
   * @returns Observable sin contenido cuando el registro finaliza correctamente.
   */
  save(paylaod: CategoryPointsFormData): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/save`,
      paylaod
    );
  }

  /**
   * Actualiza un punto por categoría existente.
   * 
   * @param id Identificador del punto por categoría.
   * @param payload Información actualizada del punto por categoría.
   * @returns Observable sin contenido cuando la actualización finaliza correctamente.
   */
  update(id: number, payload: CategoryPointsFormData): Observable<void> {
    return this.webRequestService.put<void>(
      `${this.endpoint}/update/${id}`,
      payload
    );
  }

  /**
   * Elimina un punto por categoría con su identificador.
   * 
   * @param id Identificador del punto por categoría.
   * @returns Observable sin contenido cuando la eliminación finaliza correctamente.
   */
  delete(id: number): Observable<void> {
    return this.webRequestService.delete<void>(
      `${this.endpoint}/delete/${id}`,
    );
  }

  /**
   * Elimina varios puntos por categoría en una sola operación. 
   * 
   * @param payload Identificadores de los puntos por categoría.
   * @returns Observable sin contenido cuando la eliminación masiva finaliza correctamente.
   */
  deleteBulk(payload: DeleteBulkCategoryPointsRequest): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/delete-bulk`,
      payload
    );
  }
}