/**
 * Autor: GRUPO DE DESARROLLO ESPECÍFICO - CIADTI - Universidad de Pamplona
 * Modificaciones:
 * 09/11/2026 - Leonel Antonio Perez Rios - Ajuste de opciones de administración: Tipo actividades y Proyectos
 * 11/11/2026 - Leonel Antonio Perez Rios - Se retira la opción Proyectos tras moverla a nivel de sidebar
 * 24/11/2026 - Juan Diego Florez - Tarjeta de Tablas básicas debajo de la tarjeta de Administración
 * 02/12/2026 - Juan Diego Florez Vera - Se agrega el ítem Restricciones de actividades
 */
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Breadcrumb } from '../../../shared/components/common/breadcrumb/breadcrumb';
import { Icon } from '../../../shared/ui/icon/icon';
import { AppIconName } from '../../../shared/ui/icon/icons';

type AdministrationMenuItem = {
  label: string;
  icon: AppIconName;
  path?: string;
  disabled?: boolean;
};

type AdministrationMenuGroup = {
  title: string;
  items: AdministrationMenuItem[];
};

@Component({
  selector: 'app-administration-view',
  standalone: true,
  imports: [RouterModule, Breadcrumb, Icon],
  templateUrl: './administration-view.html',
})
export class AdministrationView {
  readonly cardHeader = {
    title: 'Administración',
    description: 'Administra los parámetros base del sistema',
    icon: 'adjustmentsHorizontal' as AppIconName,
  };

  readonly menuGroups: AdministrationMenuGroup[] = [
    {
      title: 'Estructura y flujo',
      items: [
        {
          label: 'Coordinaciones',
          icon: 'home',
          path: 'coordinaciones',
        },
        {
          label: 'Estados',
          icon: 'adjustmentsHorizontal',
          path: 'estados',
        },
        {
          label: 'Perfiles',
          icon: 'userCircle',
          path: 'perfiles',
        },
      ],
    },
    {
      title: 'Vinculación y actividades',
      items: [
        {
          label: 'Tipos de vinculación',
          icon: 'academicCap',
          path: 'tipos-vinculacion',
        },
        {
          label: 'Tipo actividades',
          icon: 'bookOpen',
          path: 'tipo-actividades',
        },
        {
          label: 'Vinculación actividades',
          icon: 'academicCap',
          path: 'vinculacion-actividades',
        },
        {
          label: 'Restricciones de actividades',
          icon: 'academicCap',
          path: 'restricciones-actividades',
        },
        {
          label: 'Materias particulares',
          icon: 'bookOpen',
          path: 'materias-particulares',
        },
      ],
    },
    {
      title: 'Liquidación y puntos',
      items: [
        {
          label: 'Puntos por vigencia',
          icon: 'calendar',
          path: 'puntos-vigencia',
        },
        {
          label: 'Puntos por categoría',
          icon: 'award',
          path: 'puntos-categoria',
        },
      ],
    },
    {
      title: 'Complementarios',
      items: [
        {
          label: 'Novedades',
          icon: 'newspaper',
          path: 'tablas-basicas/novedades',
        },
        {
          label: 'Tipos de documentos',
          icon: 'file',
          path: 'tipos-documentos',
        },
        {
          label: 'Grupos de Convocatoria',
          icon: 'calendar',
          path: 'grupos-convocatoria',
        },
      ],
    },
  ];
}
