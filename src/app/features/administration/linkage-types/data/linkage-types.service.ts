import {
  Injectable,
  inject,
} from '@angular/core';

import {
  Observable,
  forkJoin,
} from 'rxjs';

import {
  WebRequestService,
} from '../../../../core/service/web-request-service';

import {
  LinkageTypeItem,
  LinkageTypeFormData,
  TeacherClassificationItem,
  TeacherDedicationItem,
  LinkageEnumItem,
  LinkageTypeCatalogs,
} from '../model/linkage-types.model';
import { PageResponse } from '../../../../shared/model/page-response.model';

@Injectable({
  providedIn: 'root',
})
export class LinkageTypesService {

  private readonly webRequestService =
    inject(WebRequestService);

  private readonly endpoint =
    '/configuration/administration/linkage-types';


  /**
   * Lista los tipos de vinculación registrados.
   */

  listLinkageTypes(): Observable<LinkageTypeItem[]> {

    return this.webRequestService.get<
      LinkageTypeItem[]
    >(
      `${this.endpoint}/list`,
    );
  }

  /**
   * Lista los tipos de vinculación registrados mediante paginación.
   */

  listLinkageTypesPaginated(page: number, size: number, sortBy: string, sortDirection: 'asc'|'desc', searchTerm: string): Observable<PageResponse<LinkageTypeItem>> {

    return this.webRequestService.get<
      PageResponse<LinkageTypeItem>
    >(
      `${this.endpoint}/list-paginated`, { page, size, sortBy, sortDirection: sortDirection.toUpperCase(), searchTerm },
    );
  }


  /**
   * Consulta un tipo de vinculación por ID.
   */

  getLinkageTypeById(
    id: number,
  ): Observable<LinkageTypeItem> {

    return this.webRequestService.get<
      LinkageTypeItem
    >(
      `${this.endpoint}/${id}`,
    );
  }


  /**
   * Registra un nuevo tipo de vinculación.
   */

  saveLinkageType(
    payload: LinkageTypeFormData,
  ): Observable<LinkageTypeItem> {

    return this.webRequestService.post<
      LinkageTypeItem
    >(
      this.endpoint,
      payload,
    );
  }


  /**
   * Actualiza un tipo de vinculación.
   */

  updateLinkageType(
    id: number,
    payload: LinkageTypeFormData,
  ): Observable<LinkageTypeItem> {

    return this.webRequestService.put<
      LinkageTypeItem
    >(
      `${this.endpoint}/${id}`,
      payload,
    );
  }


  /**
   * Elimina un tipo de vinculación.
   */

  deleteLinkageType(
    id: number,
  ): Observable<void> {

    return this.webRequestService.delete<void>(
      `${this.endpoint}/${id}`,
    );
  }


  /**
   * Elimina varios tipos de vinculación.
   */

  deleteLinkageTypes(
    ids: number[],
  ): Observable<void> {

    return this.webRequestService.deleteWithBody<void>(
      `${this.endpoint}/batch`,
      ids,
    );
  }


  /**
   * Consulta las clasificaciones docentes.
   */

  listClassifications(): Observable<
    TeacherClassificationItem[]
  > {

    return this.webRequestService.get<
      TeacherClassificationItem[]
    >(
      `${this.endpoint}/classifications`,
    );
  }


  /**
   * Consulta las dedicaciones docentes.
   */

  listDedications(): Observable<
    TeacherDedicationItem[]
  > {

    return this.webRequestService.get<
      TeacherDedicationItem[]
    >(
      `${this.endpoint}/dedications`,
    );
  }


  /**
   * Consulta los tipos de contrato
   * definidos en el enum del backend.
   */

  listContractTypes(): Observable<LinkageEnumItem[]> {

    return this.webRequestService.get<
      LinkageEnumItem[]
    >(
      `${this.endpoint}/contract-types`,
    );
  }


  /**
   * Consulta las formas de pago
   * definidas en el enum del backend.
   */

  listPaymentTypes(): Observable<LinkageEnumItem[]> {

    return this.webRequestService.get<
      LinkageEnumItem[]
    >(
      `${this.endpoint}/payment-types`,
    );
  }


  /**
   * Consulta los tipos de horas
   * definidos en el enum del backend.
   */

  listHourTypes(): Observable<LinkageEnumItem[]> {

    return this.webRequestService.get<
      LinkageEnumItem[]
    >(
      `${this.endpoint}/hour-types`,
    );
  }


  /**
   * Consulta todos los catálogos necesarios
   * para la tabla y el formulario.
   */

  loadCatalogs(): Observable<LinkageTypeCatalogs> {

    return forkJoin({

      classifications:
        this.listClassifications(),

      dedications:
        this.listDedications(),

      contractTypes:
        this.listContractTypes(),

      paymentTypes:
        this.listPaymentTypes(),

      hourTypes:
        this.listHourTypes(),

    });
  }

}