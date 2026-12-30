import { LinkageTypeItem } from "../../professor-preload/model/linkage-type.model";
import { BulkChangeProfessorLoadStateRequest, ProfessorLoadItem } from "../../professor-preload/model/professor-load.model";

interface CatalogOptionItem {
  id: number;
  label: string;
  codigo?: string | null;
}

export interface NormCatalogs {
  tipos: CatalogOptionItem[];
  entidades: CatalogOptionItem[];
}

export interface ResolutionItem {
  idDocumentoContrato: number | null;
  idDocumentoVinculacion: number | null;
  numeroResolucion: string | null;
  fechaExpedicion: string | null;
  fechaInicio: string | null;
  fechaFin: string | null;
}

export interface ResolutionProfessorLoadItem extends ProfessorLoadItem {
  resolucion: ResolutionItem;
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

export interface GenerateResolutionDocumentPayload {
  nombrePlantilla: string;
  anioVigencia: number;
  idTipoNormaGeneral: number;
  idEntidadEmisora: number;

  // Opcionales. Compartido entre planillas ASUP y planillas SIUP
  fechaRectoral: string;
  numeroRectoral: string;
  adicionalRectoral: string;
  
  // Opcionales. Usado solo en planillas ASUP
  fechaNegociaciones: string;

  // Opcionales. Usados solo en planillas CIUP
  fechaVinculoInvestigadores: string;
  numeroVinculoInvestigadores: string;
  fechaVinculacionInvestigadores: string;

  fechaCiarp: string;
  numeroCiarp: string;
  fechaCdp: string;
  numeroCdp: string;

  descripcion: string;
  numeroNorma: string;
  fechaExpedicion: string;
  fechaInicioVigencia: string;
  fechaFinVigencia: string;
  firmas: ResolutionDocumentSignature[];

  docentes: {
    idCargaDocente: number;
    fechaInicio: string;
    fechaFin: string;
  }[];
}

export interface ResolutionDocumentSignature {
  rol: string;
  nombre: string;
  funcion: string|null;
}

export interface ResolutionDocumentTreeGroup {
  numeroResolucion: string;
  fechas: ResolutionDocumentTreeDateGroup[];
}

export interface ResolutionDocumentTreeDateGroup {
  fechaExpedicion: string;
  docentes: ResolutionProfessorLoadItem[];
}

export interface GenerateResolutionDocumentRequest {
  norma: GenerateResolutionDocumentPayload;
  cambioEstado: BulkChangeProfessorLoadStateRequest;
}