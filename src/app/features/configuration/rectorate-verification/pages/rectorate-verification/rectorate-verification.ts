import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GlobalVerificationView } from '../../../shared/components/global-verification-view/global-verification-view';
import { COORDINATION_VIEW_API } from '../../../shared/coordination-view.api';
import { VERIFICATION_API } from '../../../shared/verification-api.token';
import { RectorateVerificationService } from '../../data/rectorate-verification.service';

@Component({
  selector: 'app-rectorate-verification',
  imports: [GlobalVerificationView],
  templateUrl: './rectorate-verification.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: VERIFICATION_API, useExisting: RectorateVerificationService },
    { provide: COORDINATION_VIEW_API, useExisting: RectorateVerificationService },
  ],
})
export class RectorateVerification {}
