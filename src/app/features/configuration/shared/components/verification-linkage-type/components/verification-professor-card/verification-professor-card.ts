import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { Checkbox } from '../../../../../../../shared/components/form/input/checkbox';
import { Icon } from '../../../../../../../shared/ui/icon/icon';
import { LinkageTypeItem } from '../../../../../professor-preload/model/linkage-type.model';
import { isOnceMesesProfessor } from '../../../../../professor-preload/model/professor-form.config';
import {
  ProfessorLoadItem,
  professorLoadDisplayName,
  professorLoadStatus,
} from '../../../../../professor-preload/model/professor-load.model';
import {
  ProfessorActivityBlockBadge,
  ProfessorCardHoursInfo,
  VerificationStatusBadge,
  buildVerificationBadge,
  hasProfessorActivities,
  mapActivityBlockBadges,
  professorCategorySubtitle,
  resolveProfessorContractLabel,
  resolveProfessorDateRangeLabel,
  resolveProfessorHoursInfo,
} from '../../verification-card.model';

const LABEL_WITH_ACTIVITIES = 'Con actividades';
const LABEL_WITHOUT_ACTIVITIES = 'Sin actividades';
const LABEL_ONCE_MESES = '11 meses';
const LABEL_OUT_OF_RANGE = 'Fuera de rango';
const SUMMARY_TOOLTIP_PREFIX = 'Ver resumen de ';

@Component({
  selector: 'app-verification-professor-card',
  imports: [Checkbox, Icon],
  templateUrl: './verification-professor-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificationProfessorCard {
  readonly professor = input.required<ProfessorLoadItem>();
  readonly linkageType = input<LinkageTypeItem | null>(null);
  readonly selected = input(false);
  readonly selectable = input(false);
  readonly showCheckbox = input(false);
  readonly disabled = input(false);

  readonly selectionChange = output<boolean>();
  readonly viewSummary = output<void>();

  readonly displayName = computed(() =>
    professorLoadDisplayName(this.professor()),
  );

  readonly summaryActionLabel = computed(
    () => `${SUMMARY_TOOLTIP_PREFIX}${this.displayName()}`,
  );

  readonly category = computed(() =>
    professorCategorySubtitle(this.professor()),
  );

  readonly statusBadge = computed<VerificationStatusBadge | null>(() => {
    const status = professorLoadStatus(this.professor().estadoCarga);
    return status ? buildVerificationBadge(status.label, status.tone) : null;
  });

  readonly activitiesBadge = computed<VerificationStatusBadge>(() =>
    hasProfessorActivities(this.professor())
      ? buildVerificationBadge(LABEL_WITH_ACTIVITIES, 'brand')
      : buildVerificationBadge(LABEL_WITHOUT_ACTIVITIES, 'warning'),
  );

  readonly onceMesesBadge = computed<VerificationStatusBadge | null>(() =>
    isOnceMesesProfessor(this.professor().onceMeses)
      ? buildVerificationBadge(LABEL_ONCE_MESES, 'info')
      : null,
  );

  readonly hoursInfo = computed<ProfessorCardHoursInfo>(() =>
    resolveProfessorHoursInfo(this.professor(), this.linkageType()),
  );

  readonly outOfRangeBadge = computed<VerificationStatusBadge | null>(() =>
    this.hoursInfo().isOutOfRange
      ? buildVerificationBadge(LABEL_OUT_OF_RANGE, 'warning')
      : null,
  );

  readonly contractLabel = computed(() =>
    resolveProfessorContractLabel(this.professor(), this.linkageType()),
  );

  readonly dateRange = computed(() =>
    resolveProfessorDateRangeLabel(this.professor()),
  );

  readonly activityBlocks = computed<ProfessorActivityBlockBadge[]>(() =>
    mapActivityBlockBadges(this.professor().horasPorBloque),
  );

  readonly latestComment = computed(
    () => this.professor().ultimoComentario?.trim() || null,
  );
}
