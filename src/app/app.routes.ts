import { Routes } from '@angular/router';
import { AppLayout } from './shared/layout/app-layout/app-layout';
import { PreloadCall } from './features/configuration/preload-call/pages/preload-call/preload-call';
import { ProfessorPreload } from './features/configuration/professor-preload/pages/professor-preload/professor-preload';

import { administrationRoutes } from './features/administration/administration.routes';
import { Projects } from './features/administration/projects/pages/projects/projects';
import { ProjectCalls } from './features/administration/project-calls/pages/project-calls/project-calls';
import { ProjectTypes } from './features/administration/project-types/pages/project-types/project-types';
import { SessionRequired } from './features/auth/session-required/session-required';
import { authGuard } from './core/guards/auth.guard';
import { homeRedirectGuard, menuGuard } from './core/guards/menu.guard';
import { TeacherAccess } from './features/public-view/professor-access/professor-access';
import { publicViewRoutes } from './features/public-view/public-view.routes';
import { publicSessionGuard } from './core/guards/public-session.guard';
import { DeanVerification } from './features/configuration/dean-verification/pages/dean-verification/dean-verification';
import { ViceacadVerification } from './features/configuration/viceacad-verification/pages/viceacad-verification/viceacad-verification';
import { RectorateVerification } from './features/configuration/rectorate-verification/pages/rectorate-verification/rectorate-verification';
import { HumanResourcesVerification } from './features/configuration/human-resources-verification/pages/human-resources-verification/human-resources-verification';
import { Resolutions } from './features/configuration/resolutions/pages/resolutions/resolutions';

export const routes: Routes = [
  {
    path: 'sesion-requerida',
    component: SessionRequired,
    title: 'Sesión requerida',
  },
  {
    path: 'acceso-docente',
    component: TeacherAccess,
    title: 'Acceso docente - RVD',
  },
  {
    path: 'publico',
    component: AppLayout,
    title: 'RVD UPN',
    canActivate: [publicSessionGuard],
    canActivateChild: [publicSessionGuard],
    children: publicViewRoutes,
  },
  {
    path: '',
    redirectTo: '/rvd',
    pathMatch: 'full',
  },
  {
    path: 'rvd',
    component: AppLayout,
    title: 'RVD UPN',
    canActivate: [authGuard],
    canActivateChild: [menuGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [homeRedirectGuard],
        children: [],
      },
      { path: 'convocatoria-precarga', component: PreloadCall },
      { path: 'precarga-docente', component: ProfessorPreload },
      { path: 'administracion', children: administrationRoutes },
      { path: 'proyectos', component: Projects },
      { path: 'convocatorias-de-proyecto', component: ProjectCalls },
      { path: 'tipos-de-proyecto', component: ProjectTypes },
      { path: 'verificacion-decano', component: DeanVerification },
      { path: 'verificacion-viceacademica', component: ViceacadVerification },
      { path: 'verificacion-rectoria', component: RectorateVerification },
      {path: 'verificacion-talento-humano',component: HumanResourcesVerification,},
      { path: 'resoluciones', component: Resolutions },
    ],
  },
];
