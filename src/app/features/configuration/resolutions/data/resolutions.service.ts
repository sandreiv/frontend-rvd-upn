import { inject, Injectable } from "@angular/core";
import { WebRequestService } from "../../../../core/service/web-request-service";
import { map, Observable } from "rxjs";
import { CoordinationApiItem, CoordinationItem, CoordinationPreloadCallApi, normalizeCoordinationItem } from "../../professor-preload/model/coordination.model";
import { UniversityPeriodItem } from "../../preload-call/model/preload-call.model";
import { ProfessorLoadSummary } from "../../dean-verification/model/professor-load-summary.model";
import { BulkChangeProfessorLoadStateRequest, ChangeProfessorLoadStateRequest, ProfessorLoadState } from "../../professor-preload/model/professor-load.model";
import { AssignResolutionPayload, GenerateResolutionDocumentPayload, GenerateResolutionDocumentRequest, NormCatalogs, ResolutionLinkageTypesListResponse, ResolutionLinkageTypeWithProfessorsItem } from "../model/resolutions.model";
import { HttpResponse } from "@angular/common/http";

@Injectable({
  providedIn: 'root',
})
export class ResolutionsService {
  private readonly webRequestService = inject(WebRequestService);
  private readonly endpoint = '/configuration/resolutions';

  /**
   * Lista los periodos universitarios disponibles.
   */
  getUniversityPeriod(): Observable<UniversityPeriodItem[]> {
    return this.webRequestService.get<UniversityPeriodItem[]>(
      `${this.endpoint}/list-university-period`,
    );
  }
  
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
   * Lista las coordinaciones padres (facultades)
   */
  getFaculties(
    idPeriodoUniversidad: number,
    idConvocatoria: number,
  ): Observable<CoordinationItem[]> {
    return this.webRequestService
      .get<CoordinationApiItem[]>(`${this.endpoint}/list-faculties`, {
        idPeriodoUniversidad,
        idConvocatoria,
      })
      .pipe(map((items) => items.map(normalizeCoordinationItem)));
  }

  /**
   * Obtiene los catálogos requeridos para administrar la generación de la norma.
   *
   * @returns Observable con los catálogos disponibles.
  */
  getCatalogs(): Observable<NormCatalogs> {
    return this.webRequestService.get<NormCatalogs>(
      `${this.endpoint}/catalogs`,
    );
  }

  /**
   * Lista tipos de vinculación de la convocatoria con sus docentes del perfil Admin resoluciones.
   * El backend filtra por PERFILESTADO y evita el N+1 de tipos más docentes.
   *
   * @param idConvocatoria Identificador de la convocatoria.
   * @param idConvocatoria Identificador de la coordinación padre.
   * @returns Observable con los tipos y sus docentes. Lista vacía si el perfil no tiene estados.
   */
  listLinkageTypesWithProfessors(
    idConvocatoria: number,
    idsCoordinacion: number[],
  ): Observable<ResolutionLinkageTypeWithProfessorsItem[]> {
    return this.webRequestService
      .get<ResolutionLinkageTypesListResponse>(
        `${this.endpoint}/list-linkage-types-with-professors`,
        { idConvocatoria, idsCoordinacion },
      )
      .pipe(map((response) => response.tipoVinculaciones ?? []));
  }

  /**
   * Obtiene el resumen de una carga docente visible para el administrador de resoluciones.
   * Incluye contratación, horas por actividad y centros de costo.
   *
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable con el resumen. 404 si no existe y 403 si no es del administrador.
   */
  getProfessorLoadSummary(idCargaDocente: number): Observable<ProfessorLoadSummary> {
    return this.webRequestService.get<ProfessorLoadSummary>(
      `${this.endpoint}/professor-load-summary`,
      { idCargaDocente },
    );
  }

  /**
   * Asigna números de resolución con fechas comunes a los docentes seleccionados
   * 
   * @param payload Información de la resolución y los docentes asociados.
   * @returns Observable sin contenido cuando la creación finaliza correctamente.
   */
  assignResolutionsNumbers(payload: AssignResolutionPayload): Observable<void> {
    return this.webRequestService.post<void>(
      `${this.endpoint}/assign-resolutions-number`,
      payload
    );
  }

  /**
   * Elimina el numero de resolución registrado para la carga docente
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable sin contenido cuando la actualización finaliza correctamente.
   */
  removeResolutionNumber(idCargaDocente: number): Observable<void> {
    return this.webRequestService.put<void>(
      `${this.endpoint}/remove-resolution-number/${idCargaDocente}`,
      { }
    );
  }

  /**
   * Asigna la información general de la norma a los docentes seleccionados, creando diferentes
   * registros de normas dependiendo de las fechas asignadas a cada docente
   * 
   * @param payload Información de la norma y los docentes asociados
   * @returns Observable sin contenido cuando la creación finaliza correctamente.
   */
  generateNormDocument(payload: GenerateResolutionDocumentPayload, dtoState: BulkChangeProfessorLoadStateRequest): Observable<HttpResponse<Blob>> {
    const request: GenerateResolutionDocumentRequest = {
      norma: payload,
      cambioEstado: dtoState,
    };

    return this.webRequestService.postBlobResponse(`${this.endpoint}/generate-norm-document`,
      request
    );
  }

  /**
   * Elimina el documento generado y desvincula la norma de la carga docente.
   * @param idCargaDocente Identificador de la carga docente.
   * @returns Observable sin contenido cuando la actualización finaliza correctamente.
   */
  removeNormDocument(idCargaDocente: number, dtoState: ChangeProfessorLoadStateRequest): Observable<void> {
    return this.webRequestService.put<void>(
      `${this.endpoint}/remove-norm-document/${idCargaDocente}`,
      dtoState
    );
  }

  /**
   * Lista los estados siguientes del estado actual de la carga.
   * El backend usa el perfil Admin resoluciones y la persona autenticada.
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
   * Cambia el estado de una carga docente visible para el administrador de resoluciones.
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

  /**
   * Carga la imagen de firma de una resolución.
   *
   * @param archivo Imagen seleccionada.
   * @returns Ruta relativa del archivo almacenado.
   */
  uploadSignatureFile(archivo: File): Observable<{ rutaArchivo: string }> {
    const formData = new FormData();
    formData.append('archivo', archivo);

    return this.webRequestService.postFormData<{ rutaArchivo: string }>(
      `${this.endpoint}/signature-file`,
      formData,
    );
  }

  /**
   * Elimina físicamente la imagen de firma almacenada.
   *
   * @param rutaArchivo Ruta relativa devuelta al cargar la imagen.
   * @returns Observable sin contenido cuando la eliminación finaliza correctamente.
   */
  deleteSignatureFile(rutaArchivo: string): Observable<void> {
    return this.webRequestService.delete<void>(
      `${this.endpoint}/signature-file`,
      { rutaArchivo },
    );
  }
}