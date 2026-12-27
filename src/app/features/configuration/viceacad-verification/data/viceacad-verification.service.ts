import { Injectable } from '@angular/core';
import { BaseVerificationService } from '../../shared/base-verification.service';

@Injectable({
  providedIn: 'root',
})
export class ViceacadVerificationService extends BaseVerificationService {
  protected readonly endpoint = '/configuration/viceacad';
}
