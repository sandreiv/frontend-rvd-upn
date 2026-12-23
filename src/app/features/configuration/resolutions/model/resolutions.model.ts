import { LinkageTypeItem } from "../../professor-preload/model/linkage-type.model";
import { ProfessorLoadItem } from "../../professor-preload/model/professor-load.model";


export interface ResolutionProfessorLoadItem extends ProfessorLoadItem {
  numeroResolucion: string | null;
}

export interface ResolutionLinkageTypeWithProfessorsItem extends LinkageTypeItem {
  docentes: ResolutionProfessorLoadItem[];
}

export interface ResolutionLinkageTypesListResponse {
  tipoVinculaciones: ResolutionLinkageTypeWithProfessorsItem[];
}