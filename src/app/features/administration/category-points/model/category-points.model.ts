import { CatalogOptionItem } from "../../coordination-administration/model/coordination-administration.model";

export interface CategoryPointsCatalogs {
  niveles: CatalogOptionItem[];
  categorias: CatalogOptionItem[];
}

export interface CategoryPointsItem {
  id: number;
  idNivelEducativo: number;
  nivelEducativo: string;
  idCategoriaCatedratico: number;
  categoriaCatedratico: string;
  puntos: string;
  valorPunto: string;
  estado: '1' | '0';
}

export interface CategoryPointsFormData {
  idNivelEducativo: number;
  idCategoriaCatedratico: number;
  puntos: number;
  valorPunto: number;
  estado: '1' | '0';
}

export interface DeleteBulkCategoryPointsRequest {
  ids: number[];
}