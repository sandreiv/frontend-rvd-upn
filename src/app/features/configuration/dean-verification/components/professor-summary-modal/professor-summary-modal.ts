import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Modal } from '../../../../../shared/ui/modal/modal';
import {
  ProfessorLoadItem,
  professorLoadDisplayName,
} from '../../../professor-preload/model/professor-load.model';

@Component({
  selector: 'app-professor-summary-modal',
  imports: [Modal, Icon],
  templateUrl: './professor-summary-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfessorSummaryModal {
  readonly isOpen = input(false);
  readonly professor = input<ProfessorLoadItem | null>(null);
  readonly close = output<void>();

  professorDisplayName(): string {
    const professor = this.professor();
    return professor ? professorLoadDisplayName(professor) : '-';
  }
}
