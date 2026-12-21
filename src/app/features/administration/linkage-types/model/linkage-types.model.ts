/**
 * Tipo de vinculación registrado.
 */
export interface LinkageTypeItem {
  id: number;
  idClasificacionDocente: number;
  idDedicacionDocente: number;
  minimo: string;
  maximo: string;
  formaPago: string;
  tipoContrato: string;
  esPlanta: number;
  esMedioTiempo: number;
  tipoHoras: string;
}

/**
 * Información para crear o actualizar
 * un tipo de vinculación.
 */
export interface LinkageTypeFormData {
  idClasificacionDocente: number;
  idDedicacionDocente: number;
  minimo: string;
  maximo: string;
  formaPago: string;
  tipoContrato: string;
  esPlanta: number;
  esMedioTiempo: number;
  tipoHoras: string;
}

/**
 * Clasificación docente.
 */
export interface TeacherClassificationItem {
  id: number;
  descripcion: string;
}

/**
 * Dedicación docente.
 */
export interface TeacherDedicationItem {
  id: number;
  descripcion: string;
}

/**
 * Opción obtenida desde un enum del backend.
 */
export interface LinkageEnumItem {
  valor: string;
  descripcion: string;
}

/**
 * Información complementaria para visualizar
 * un tipo de vinculación en la tabla.
 */
export interface LinkageTypeTableItem
  extends LinkageTypeItem {

  descripcionClasificacionDocente: string;

  descripcionDedicacionDocente: string;

  descripcionTipoContrato: string;

  descripcionFormaPago: string;

  descripcionTipoHoras: string;
}

/**
 * Catálogos disponibles para el formulario.
 */
export interface LinkageTypeCatalogs {
  classifications: TeacherClassificationItem[];
  dedications: TeacherDedicationItem[];
  contractTypes: LinkageEnumItem[];
  paymentTypes: LinkageEnumItem[];
  hourTypes: LinkageEnumItem[];
}