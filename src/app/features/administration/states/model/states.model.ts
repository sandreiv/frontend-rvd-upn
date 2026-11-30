export interface NextStateItem {
  id: number;
  nombre: string;
}

export interface StateItem {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: string;
  orden: string;
  estadosSiguientes?: NextStateItem[];
}

export interface StateFormData {
  nombre: string;
  descripcion: string;
  tipo: string;
  orden: string;
}

export interface NextStatesFormData {
  estadosDestinoIds: number[];
}