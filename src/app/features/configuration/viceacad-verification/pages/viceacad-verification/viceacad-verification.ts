import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GlobalVerificationView } from '../../../shared/components/global-verification-view/global-verification-view';
import { COORDINATION_VIEW_API } from '../../../shared/coordination-view.api';
import { VERIFICATION_API } from '../../../shared/verification-api.token';
import { ViceacadVerificationService } from '../../data/viceacad-verification.service';

@Component({
  selector: 'app-viceacad-verification',
  imports: [GlobalVerificationView],
  templateUrl: './viceacad-verification.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: VERIFICATION_API, useExisting: ViceacadVerificationService },
    { provide: COORDINATION_VIEW_API, useExisting: ViceacadVerificationService },
  ],
})
export class ViceacadVerification {}
