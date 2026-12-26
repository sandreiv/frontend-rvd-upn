import { LinkageTypeItem } from "../../professor-preload/model/linkage-type.model";
import { ProfessorLoadItem } from "../../professor-preload/model/professor-load.model";


export interface ResolutionProfessorLoadItem extends ProfessorLoadItem {
  idDocumentoContrato: number | null;
  idDocumentoVinculacion: number | null;
  numeroResolucion: string | null;
}

export interface ResolutionLinkageTypeWithProfessorsItem extends LinkageTypeItem {
  docentes: ResolutionProfessorLoadItem[];
}

export interface ResolutionLinkageTypesListResponse {
  tipoVinculaciones: ResolutionLinkageTypeWithProfessorsItem[];
}

export interface AssignResolutionPayload {
  fechaExpedicion: string;
  fechaInicio: string;
  fechaFin: string;
  docentes: {
    idCargaDocente: number;
    numeroResolucion: string;
  }[];
}