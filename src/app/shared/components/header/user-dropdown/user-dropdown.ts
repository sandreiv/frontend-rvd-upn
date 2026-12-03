import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';

import { Router } from '@angular/router';
import { AuthService } from '../../../../core/service/auth-service';
import { AvatarText } from '../../../ui/avatar/avatar-text';
import { Icon } from '../../../ui/icon/icon';
import { PublicSessionService } from '../../../../core/service/public-session.service';

@Component({
  selector: 'app-user-dropdown',
  imports: [CommonModule, RouterModule, AvatarText, Icon],
  templateUrl: './user-dropdown.html',
  styleUrl: './user-dropdown.css',
})
export class UserDropdown {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly authService = inject(AuthService);
  private readonly publicSession = inject(PublicSessionService);
  private readonly router = inject(Router);

  readonly isOpen = signal(false);

  readonly user = computed(() => this.authService.currentUser());

  readonly displayName = computed(() => {
    if (this.isPublicArea()) {
      return this.publicDisplayName();
    }

    return this.personName() || 'Usuario';
  });

  readonly sessionLabels = computed(() => {
    if (this.isPublicArea()) {
      return [] as string[];
    }

    return this.authService
      .getPerfiles()
      .map((perfil) => perfil.nombre.trim())
      .filter((nombre) => nombre.length > 0);
  });

  toggleDropdown(): void {
    this.isOpen.update((value) => !value);
  }

  closeDropdown(): void {
    this.isOpen.set(false);
  }

  onLogout(): void {
    this.closeDropdown();

    if (this.isPublicArea()) {
      this.publicSession.logout();
      return;
    }

    this.authService.logout();
  }

  @HostListener('document:mousedown', ['$event'])
  onDocumentMouseDown(event: MouseEvent): void {
    if (!this.isOpen()) {
      return;
    }

    const target = event.target as Node | null;
    const root = this.elementRef.nativeElement;

    if (root && target && !root.contains(target)) {
      this.closeDropdown();
    }
  }

  private isPublicArea(): boolean {
    return this.router.url.split('?')[0].startsWith('/publico');
  }

  private publicDisplayName(): string {
    return (
      this.publicSession.teacher()?.nombreCompleto?.trim() ||
      this.publicSession.teacher()?.numeroDocumento ||
      'Docente'
    );
  }

  private personName(): string {
    return (
      this.user()?.nombreCompleto?.trim() ||
      this.user()?.username?.trim() ||
      ''
    );
  }
}
