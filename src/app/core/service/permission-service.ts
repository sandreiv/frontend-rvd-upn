import { computed, inject, Injectable } from '@angular/core';
import { FuncionalidadNodo } from '../model/funcionalidad.model';
import { forNext } from '../utils/for-next.function';
import { MenuService } from './menu-service';

/**
 * Permisos por código de funcionalidad (hijas de Vortal).
 * Por ahora no se usa en la UI; el menú solo depende de FUNC_ROUTE_MAP.
 */
@Injectable({
  providedIn: 'root',
})
export class PermissionService {
  private readonly menuService = inject(MenuService);

  private readonly funcCodes = computed(() => {
    const codes = new Set<string>();
    collectCodes(this.menuService.tree(), codes);
    return codes;
  });

  can(codigo: string): boolean {
    return this.funcCodes().has(codigo);
  }
}

function collectCodes(
  nodos: FuncionalidadNodo[],
  codes: Set<string>,
): void {
  forNext(nodos, (nodo) => {
    if (nodo.codigo) {
      codes.add(nodo.codigo);
    }

    collectCodes(nodo.funHijas, codes);
  });
}
