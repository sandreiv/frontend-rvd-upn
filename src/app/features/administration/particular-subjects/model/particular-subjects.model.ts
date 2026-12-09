/**
 * Materia particular registrada.
 */
export interface ParticularSubjectItem {
  id: number;
  codigoMateria: number;
  nombreMateria: string | null;
  idPrograma: number | null;
  nombrePrograma: string | null;
  tipoMateria: string;
  descripcionTipoMateria: string;
  docentesXgrupo: number | null;
}

/**
 * Información para crear o actualizar
 * una materia particular.
 */
export interface ParticularSubjectFormData {
  codigoMateria: number;
  idPrograma: number | null;
  tipoMateria: string;
  docentesXgrupo: number | null;
}

/**
 * Tipo de materia obtenido desde el enum
 * del backend.
 */
export interface ParticularSubjectTypeItem {
  codigo: string;
  descripcion: string;
}

/**
 * Programa académico disponible.
 */
export interface ParticularSubjectProgramItem {
  id: number;
  codigo: string | null;
  nombre: string;
}

/**
 * Materia académica disponible.
 */
export interface AcademicSubjectItem {
  codigoMateria: number;
  nombre: string;
}