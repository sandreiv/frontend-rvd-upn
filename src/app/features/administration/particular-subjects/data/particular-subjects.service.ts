import {
  Injectable,
  inject,
} from '@angular/core';

import { Observable } from 'rxjs';

import { WebRequestService } from '../../../../core/service/web-request-service';

import {
  ParticularSubjectItem,
  ParticularSubjectFormData,
  ParticularSubjectTypeItem,
  ParticularSubjectProgramItem,
  AcademicSubjectItem,
} from '../model/particular-subjects.model';
import { PageResponse } from '../../../../shared/model/page-response.model';

@Injectable({
  providedIn: 'root',
})
export class ParticularSubjectsService {

  private readonly webRequestService =
    inject(WebRequestService);

  private readonly endpoint =
    '/configuration/administration/particular-subjects';

  /**
   * Lista las materias particulares registradas.
   */
  listSubjects(): Observable<ParticularSubjectItem[]> {

    return this.webRequestService.get<
      ParticularSubjectItem[]
    >(
      `${this.endpoint}/list`,
    );
  }

  /**
   * Lista las materias particulares registradas mediante paginación.
   */
  listSubjectsPaginated(page: number, size: number, sortBy: string, sortDirection: 'asc'|'desc', searchTerm: string): Observable<PageResponse<ParticularSubjectItem>> {

    return this.webRequestService.get<
      PageResponse<ParticularSubjectItem>
    >(
      `${this.endpoint}/list-paginated`, { page, size, sortBy, sortDirection: sortDirection.toUpperCase(), searchTerm },
    );
  }

  /**
   * Consulta una materia particular por ID.
   */
  getSubjectById(
    id: number,
  ): Observable<ParticularSubjectItem> {

    return this.webRequestService.get<
      ParticularSubjectItem
    >(
      `${this.endpoint}/${id}`,
    );
  }

  /**
   * Registra una materia particular.
   */
  saveSubject(
    payload: ParticularSubjectFormData,
  ): Observable<void> {

    return this.webRequestService.post<void>(
      this.endpoint,
      payload,
    );
  }

  /**
   * Actualiza una materia particular.
   */
  updateSubject(
    id: number,
    payload: ParticularSubjectFormData,
  ): Observable<void> {

    return this.webRequestService.put<void>(
      `${this.endpoint}/${id}`,
      payload,
    );
  }

  /**
   * Elimina una materia particular.
   */
  deleteSubject(
    id: number,
  ): Observable<void> {

    return this.webRequestService.delete<void>(
      `${this.endpoint}/${id}`,
    );
  }

  /**
   * Elimina varias materias particulares.
   */
  deleteSubjects(
    ids: number[],
  ): Observable<void> {

    return this.webRequestService.deleteWithBody<void>(
      `${this.endpoint}/batch`,
      ids,
    );
  }

  /**
   * Obtiene los tipos de materia
   * definidos en el enum del backend.
   */
  listSubjectTypes(): Observable<
    ParticularSubjectTypeItem[]
  > {

    return this.webRequestService.get<
      ParticularSubjectTypeItem[]
    >(
      `${this.endpoint}/types`,
    );
  }

  /**
   * Busca programas académicos por
   * nombre o código.
   */
  searchPrograms(
    term: string,
  ): Observable<ParticularSubjectProgramItem[]> {

    const search =
      encodeURIComponent(term.trim());

    return this.webRequestService.get<
      ParticularSubjectProgramItem[]
    >(
      `${this.endpoint}/programs?term=${search}`,
    );
  }

  /**
   * Busca materias correspondientes
   * al programa académico seleccionado.
   */
  searchSubjects(
    idPrograma: number | null,
    term: string,
  ): Observable<AcademicSubjectItem[]> {

    const search = encodeURIComponent(term.trim());

    const params = idPrograma !== null
      ? `idPrograma=${idPrograma}&term=${search}`
      : `term=${search}`;

    return this.webRequestService.get<
      AcademicSubjectItem[]
    >(
      `${this.endpoint}/subjects?${params}`,
    );
  }

}