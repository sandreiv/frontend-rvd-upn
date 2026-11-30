import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Button } from '../../../../../shared/ui/button/button';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Modal } from '../../../../../shared/ui/modal/modal';
import { CoordinationService } from '../../data/coordination.service';
import { LinkageTypeItem } from '../../model/linkage-type.model';
import {
  ProfessorLoadItem,
  professorLoadDisplayName,
} from '../../model/professor-load.model';

@Component({
  selector: 'app-shared-professor-modal',
  imports: [Modal, Button, Icon, FormsModule],
  templateUrl: './shared-professor-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SharedProfessorModal {
  private readonly coordinationService = inject(CoordinationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isOpen = input(false);
  readonly linkageType = input<LinkageTypeItem | null>(null);
  readonly linkageLabel = input('');
  readonly idCoordinacion = input<number>(0);

  readonly close = output<void>();
  readonly selectProfessor = output<ProfessorLoadItem>();

  readonly searchQuery = signal('');
  readonly isLoading = signal(false);
  readonly candidateProfessors = signal<ProfessorLoadItem[]>([]);

  readonly filteredProfessors = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.candidateProfessors();
    if (!query) {
      return list;
    }
    return list.filter((p) =>
      (p.nombreCompleto ?? '').toLowerCase().includes(query),
    );
  });

  constructor() {
    effect(() => {
      const open = this.isOpen();
      const lt = this.linkageType();
      const coordId = this.idCoordinacion();

      if (!open || !lt?.idTipoVinculacionConvocatoria) {
        this.candidateProfessors.set([]);
        this.searchQuery.set('');
        return;
      }

      this.loadCandidates(lt.idTipoVinculacionConvocatoria, coordId);
    });
  }

  private loadCandidates(
    idTipoVinculacionConvocatoria: number,
    coordId: number,
  ): void {
    this.isLoading.set(true);
    this.coordinationService
      .listProfessors(idTipoVinculacionConvocatoria)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (professors) => {
          const coordStr = String(coordId);
          const candidates = (professors ?? []).filter((p) => {
            if (p.idCoordinacion === coordId) {
              return false;
            }
            if (p.idsCoordinacionesDetalle) {
              const ids = p.idsCoordinacionesDetalle.split(',').map((s) => s.trim());
              if (ids.includes(coordStr)) {
                return false;
              }
            }
            return true;
          });
          this.candidateProfessors.set(candidates);
          this.isLoading.set(false);
        },
        error: () => {
          this.candidateProfessors.set([]);
          this.isLoading.set(false);
        },
      });
  }

  displayName(professor: ProfessorLoadItem): string {
    return professorLoadDisplayName(professor);
  }

  onSelect(professor: ProfessorLoadItem): void {
    this.selectProfessor.emit(professor);
    this.close.emit();
  }

  onClose(): void {
    this.close.emit();
  }
}
