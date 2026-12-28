import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { WebRequestService } from '../../../../core/service/web-request-service';
import {
  PublicBasicInformation,
  PublicHiringRecord,
  PublicActivitiesResponse,
  PublicSupportDocumentCategory,
  PublicSupportDocuments,
  PublicNextState,
  PublicLoadStateTransition,
} from '../model/hiring.model';

@Injectable({ providedIn: 'root' })
export class HiringService {
  private readonly webRequestService =
    inject(WebRequestService);

  private readonly endpoint =
    '/public/work-plan';

  listHiringRecords(): Observable<
    PublicHiringRecord[]
  > {
    return this.webRequestService.get<
      PublicHiringRecord[]
    >(
      `${this.endpoint}/hiring-records`,
    );
  }

  listNextStates(
    idCargaDocente: number,
  ): Observable<PublicNextState[]> {

    return this.webRequestService.get<PublicNextState[]>(
      `${this.endpoint}/hiring-records/${idCargaDocente}/next-states`,
    );

  }

  changeLoadState(
    transition: PublicLoadStateTransition,
  ): Observable<void> {

    return this.webRequestService.post<void>(
      `${this.endpoint}/hiring-records/change-state`,
      transition,
    );

  }

  getBasicInformation(
    idCargaDocente: number,
  ): Observable<PublicBasicInformation> {
    return this.webRequestService.get<
      PublicBasicInformation
    >(
      `${this.endpoint}/hiring-records/${idCargaDocente}/basic-information`,
    );
  }

  getActivities(
    idCargaDocente: number,
    ): Observable<PublicActivitiesResponse> {
    return this.webRequestService.get<
        PublicActivitiesResponse
    >(
        `${this.endpoint}/hiring-records/${idCargaDocente}/activities`,
    );
  }



    getSupportDocumentCategories(): Observable<
    PublicSupportDocumentCategory[]
    > {

    return this.webRequestService.get<
        PublicSupportDocumentCategory[]
    >(
        `${this.endpoint}/support-documents/categories`,
    );
    }

    getSupportDocuments(
    idCargaDocente: number,
    ): Observable<PublicSupportDocuments> {

    return this.webRequestService.get<
        PublicSupportDocuments
    >(
        `${this.endpoint}/hiring-records/${idCargaDocente}/support-documents`,
    );
    }

    uploadSupportDocuments(
    idCargaDocente: number,
    codigoCategoria: string,
    archivos: File[],
    ): Observable<PublicSupportDocuments> {

    const formData = new FormData();

    formData.append(
        'codigoCategoria',
        codigoCategoria,
    );

    for (const archivo of archivos) {

        formData.append(
        'archivos',
        archivo,
        archivo.name,
        );

    }

    return this.webRequestService
        .postFormData<PublicSupportDocuments>(
        `${this.endpoint}/hiring-records/${idCargaDocente}/support-documents`,
        formData,
        );
    }

    getSupportDocumentFile(
    idCargaDocente: number,
    fileId: string,
    ): Observable<Blob> {

    return this.webRequestService.getBlob(
        `${this.endpoint}/hiring-records/${idCargaDocente}/support-documents/${encodeURIComponent(fileId)}/file`,
    );
    }

    deleteSupportDocumentFile(
    idCargaDocente: number,
    fileId: string,
    ): Observable<PublicSupportDocuments> {

    return this.webRequestService.delete<
        PublicSupportDocuments
    >(
        `${this.endpoint}/hiring-records/${idCargaDocente}/support-documents/${encodeURIComponent(fileId)}`,
    );
    }

}