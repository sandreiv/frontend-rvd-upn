import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { Button } from '../../../../../shared/ui/button/button';

@Component({
  selector: 'app-dean-verification',
  imports: [SectionFrame, Button],
  templateUrl: './dean-verification.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeanVerification {}
