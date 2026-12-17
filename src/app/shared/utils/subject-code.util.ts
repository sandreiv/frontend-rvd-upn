/** Longitud máxima de MATE_CODIGOMATERIA y MATE_MATERIABANCO. */
export const SUBJECT_CODE_MAX_LENGTH = 30;

/**
 * Conserva el código de materia o de materia banco como texto.
 * No usa conversión numérica: un guion bajo o ceros a la izquierda se pierden si se parsea.
 */
export function subjectCodeText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const code = value.trim();
  if (!code || code.length > SUBJECT_CODE_MAX_LENGTH) {
    return null;
  }

  return code;
}
