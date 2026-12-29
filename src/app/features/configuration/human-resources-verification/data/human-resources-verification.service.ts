import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { WebRequestService } from '../../../../core/service/web-request-service';

import {
  UniversityPeriodItem,
} from '../../preload-call/model/preload-call.model';

import {
  CoordinationPreloadCallApi,
  CoordinationApiItem,
  CoordinationItem,
  normalizeCoordinationItem,
} from '../../professor-preload/model/coordination.model';

import {
  LinkageTypeWithProfessorsListResponse,
} from '../../professor-preload/model/linkage-type.model';

import {
  PublicSupportDocuments,
} from '../../../public-view/hiring/model/hiring.model';

import { ReviewSupportDocumentsRequest } from '../model/support-documents-review.model';

@Injectable({
  providedIn: 'root',
})
export class HumanResourcesVerificationService {

  private readonly webRequestService = inject(WebRequestService);

  private readonly endpoint = '/configuration/th';

  getUniversityPeriods() {

    return this.webRequestService.get<UniversityPeriodItem[]>(
      `${this.endpoint}/list-university-period`,
    );

  }

  getActiveCalls(idPeriodoUniversidad: number) {

    return this.webRequestService.get<CoordinationPreloadCallApi[]>(
      `${this.endpoint}/list-active-calls`,
      { idPeriodoUniversidad },
    );

  }

  getLinkageTypesWithProfessors(
    idConvocatoria: number,
    idCoordinacion?: number,
    ) {
    const params = idCoordinacion != null
        ? { idConvocatoria, idCoordinacion }
        : { idConvocatoria };

    return this.webRequestService
        .get<LinkageTypeWithProfessorsListResponse>(
        `${this.endpoint}/list-linkage-types-with-professors`,
        params,
        )
        .pipe(
        map(response => response.tipoVinculaciones ?? []),
        );
  }

  getSupportDocuments(idCargaDocente: number) {

    return this.webRequestService.get<PublicSupportDocuments>(
        `${this.endpoint}/hiring-records/${idCargaDocente}/support-documents`,
    );

  }


  getCoordinations(
    idPeriodoUniversidad: number,
    idConvocatoria: number,
    ) {
    return this.webRequestService
        .get<CoordinationApiItem[]>(
        `${this.endpoint}/list`,
        {
            idPeriodoUniversidad,
            idConvocatoria,
        },
        )
        .pipe(
        map(items => items.map(normalizeCoordinationItem)),
        );
   }


    getSupportDocumentFile(
        idCargaDocente: number,
        fileId: string,
        ) {
        return this.webRequestService.getBlob(
            `${this.endpoint}/hiring-records/${idCargaDocente}/support-documents/${encodeURIComponent(fileId)}/file`,
        );
    }

    reviewSupportDocuments(
        idCargaDocente: number,
        payload: ReviewSupportDocumentsRequest,
    ) {
        return this.webRequestService.post<void>(
            `${this.endpoint}/hiring-records/${idCargaDocente}/review-support-documents`,
            payload,
        );
    }

}