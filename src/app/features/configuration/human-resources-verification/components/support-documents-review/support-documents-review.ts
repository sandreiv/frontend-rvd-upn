import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { Modal } from '../../../../../shared/ui/modal/modal';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { Button } from '../../../../../shared/ui/button/button';
import { Badge } from '../../../../../shared/ui/badge/badge';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { DocumentPreview } from '../../../../../shared/components/form/document-preview/document-preview';
import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';
import {
  ALLOWED_PREVIEW_MIME_TYPES,
  canPreviewSupportDocument,
  formatSupportDocumentDate,
  formatSupportDocumentSize,
  partitionSupportDocumentFiles,
  triggerBrowserFileDownload,
} from '../../../../../shared/models/support-document-files.model';

import {
  ProfessorLoadItem,
  professorLoadDisplayName,
} from '../../../professor-preload/model/professor-load.model';

import { PublicSupportDocumentFile } from '../../../../public-view/hiring/model/hiring.model';

import { HumanResourcesVerificationService } from '../../data/human-resources-verification.service';
import {
  ReviewStateAction,
  buildReviewActionHint,
  buildReviewConfirmationMessage,
  buildReviewStateActions,
} from '../../model/support-documents-review.model';

const DEFAULT_STATE_LABEL = 'Sin estado';
const OBJECT_URL_REVOKE_DELAY_MS = 1000;

interface ReviewCategoryRow {
  codigo: string;
  nombre: string;
  obligatorio: boolean;
  vigentes: PublicSupportDocumentFile[];
  rechazados: PublicSupportDocumentFile[];
  rowSpan: number;
}

@Component({
  selector: 'app-support-documents-review',
  imports: [
    Modal,
    NewModal,
    Button,
    Badge,
    Icon,
    DocumentPreview,
    CollapsibleSection,
  ],
  templateUrl: './support-documents-review.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportDocumentsReview {
  private readonly service = inject(HumanResourcesVerificationService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly professor = input.required<ProfessorLoadItem>();

  readonly close = output<void>();
  readonly reviewed = output<void>();

  readonly professorName = computed(() =>
    professorLoadDisplayName(this.professor()),
  );

  readonly professorDocument = computed(
    () => this.professor().documentoIdentidad?.trim() || '',
  );

  readonly currentStateName = computed(
    () => this.professor().estadoCarga?.nombre?.trim() || DEFAULT_STATE_LABEL,
  );

  readonly latestComment = computed(
    () => this.professor().ultimoComentario?.trim() || '',
  );

  readonly documentsResource = rxResource({
    params: () => this.professor().idCargaDocente ?? undefined,
    stream: ({ params }) => this.service.getSupportDocuments(params),
  });

  readonly categories = computed(() =>
    this.documentsResource.hasValue()
      ? this.documentsResource.value().categorias
      : [],
  );

  readonly categoryRows = computed<ReviewCategoryRow[]>(() =>
    this.categories().map((category) => {
      const { vigentes, rechazados } = partitionSupportDocumentFiles(
        category.archivos,
      );
      const baseRows = Math.max(vigentes.length, 1);
      const historyRows = rechazados.length > 0 ? 1 : 0;

      return {
        codigo: category.codigo,
        nombre: category.nombre,
        obligatorio: category.obligatorio,
        vigentes,
        rechazados,
        rowSpan: baseRows + historyRows,
      };
    }),
  );

  readonly totalFiles = computed(() =>
    this.categoryRows().reduce(
      (total, category) => total + category.vigentes.length,
      0,
    ),
  );

  readonly missingMandatoryDocuments = computed(() =>
    this.categories().filter(
      category =>
        category.obligatorio &&
        !category.archivos.some(file => !file.rechazado),
    ),
  );

  readonly approvedFiles = computed(() =>
    this.categories()
      .flatMap(category => category.archivos)
      .filter(file => file.aprobado).length,
  );

  readonly rejectedFiles = computed(() =>
    this.categories()
      .flatMap(category => category.archivos)
      .filter(file => file.rechazado).length,
  );

  readonly pendingDocuments = computed(() =>
    this.categories()
      .flatMap(category => category.archivos)
      .filter(file => file.pendiente),
  );

  readonly pendingFiles = computed(() => this.pendingDocuments().length);

  readonly activityBlocks = computed(
    () => this.professor().horasPorBloque ?? [],
  );

  readonly assignedHours = computed(
    () => this.professor().horasAsignadas ?? 0,
  );

  readonly selectedDocumentIds = signal<ReadonlySet<string>>(new Set());

  readonly selectedDocumentCount = computed(
    () =>
      this.pendingDocuments().filter(file =>
        this.selectedDocumentIds().has(file.id),
      ).length,
  );

  readonly unselectedDocumentCount = computed(
    () =>
      this.pendingDocuments().filter(
        file => !this.selectedDocumentIds().has(file.id),
      ).length,
  );

  readonly allPendingSelected = computed(
    () =>
      this.pendingDocuments().length > 0 &&
      this.unselectedDocumentCount() === 0,
  );

  readonly missingApprovedMandatoryDocuments = computed(() => {
    const selected = this.selectedDocumentIds();
    return this.categories().filter(
      category =>
        category.obligatorio &&
        !category.archivos.some(
          file => file.aprobado || (file.pendiente && selected.has(file.id)),
        ),
    );
  });

  readonly notes = signal<ReadonlyMap<string, string>>(
    new Map(),
    );

    readonly expandedNotes = signal<ReadonlySet<string>>(
    new Set(),
    );

    readonly missingNotes = computed(() =>
    this.pendingDocuments().filter(file =>
        !this.selectedDocumentIds().has(file.id) &&
        !this.notes().get(file.id)?.trim()
    ).length
    );

    toggleNote(id: string): void {

    this.expandedNotes.update(current => {

        const next = new Set(current);

        if (next.has(id)) {
        next.delete(id);
        } else {
        next.add(id);
        }

        return next;
    });
    }

    updateNote(id: string, value: string): void {

    this.notes.update(current =>
        new Map(current).set(id, value)
    );
    }

  readonly transitionComment = signal('');
  readonly pendingAction = signal<ReviewStateAction | null>(null);
  readonly submitting = signal(false);

  readonly previewOpen = signal(false);
  readonly previewLoading = signal(false);
  readonly previewError = signal<string | null>(null);
  readonly previewFileName = signal('');
  readonly previewUrl = signal<SafeResourceUrl | null>(null);

  private previewObjectUrl: string | null = null;
  private previewRequestId = 0;

  readonly downloadingFileId = signal<string | null>(null);
  readonly downloadError = signal<string | null>(null);

  readonly reviewActions = computed<ReviewStateAction[]>(() => {

  const professor = this.professor();

  const currentStateId =
    professor.idEstado ??
    professor.estadoCarga?.id ??
    null;

  return buildReviewStateActions({
        estadosSiguientes: professor.estadosSiguientes ?? [],
        currentOrder: professor.estadoCarga?.orden,

        ready:
        !this.submitting() &&
        currentStateId !== null &&
        this.documentsResource.hasValue() &&
        !this.documentsResource.error(),

        unselectedCount:
        this.unselectedDocumentCount(),

        missingApprovedCount:
        this.missingApprovedMandatoryDocuments().length,

        missingNotes:
        this.missingNotes(),
    });
  });

  readonly reviewActionHint = computed<string | null>(() => {

    if (
        !this.documentsResource.hasValue() ||
        this.documentsResource.error() ||
        this.reviewActions().length === 0
    ) {
        return null;
    }

    return buildReviewActionHint({
        unselectedCount:
        this.unselectedDocumentCount(),

        missingApprovedCount:
        this.missingApprovedMandatoryDocuments().length,

        missingNotes:
        this.missingNotes(),
    });
   });;

  readonly confirmationMessage = computed(() => {
    const action = this.pendingAction();
    if (!action) {
      return '';
    }
    return buildReviewConfirmationMessage(
      action,
      this.selectedDocumentCount(),
      this.unselectedDocumentCount(),
    );
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.previewRequestId++;
      this.revokePreviewUrl();
    });
  }

  onRequestClose(): void {
    if (this.submitting()) {
      return;
    }
    this.close.emit();
  }

  toggleSelectAllPending(): void {
    if (this.submitting()) {
      return;
    }

    if (this.allPendingSelected()) {
      this.selectedDocumentIds.set(new Set());
      return;
    }

    this.selectedDocumentIds.set(
      new Set(this.pendingDocuments().map(file => file.id)),
    );
  }

  isDocumentSelected(file: PublicSupportDocumentFile): boolean {
    if (file.aprobado) {
      return true;
    }
    if (!file.pendiente) {
      return false;
    }
    return this.selectedDocumentIds().has(file.id);
  }

  onDocumentSelectionChange(
    file: PublicSupportDocumentFile,
    checked: boolean,
  ): void {
    if (!file.pendiente || this.submitting()) {
      return;
    }

    this.selectedDocumentIds.update(current => {
      const updated = new Set(current);
      if (checked) {
        updated.add(file.id);
      } else {
        updated.delete(file.id);
      }
      return updated;
    });
  }

  onTransitionCommentChange(value: string): void {
    this.transitionComment.set(value);
  }

  requestReviewAction(action: ReviewStateAction): void {
    if (action.disabled || this.submitting()) {
      return;
    }
    this.pendingAction.set(action);
  }

  cancelReviewAction(): void {
    if (this.submitting()) {
      return;
    }
    this.pendingAction.set(null);
  }

  async confirmReviewAction(): Promise<void> {

    const action = this.pendingAction();
    const professor = this.professor();

    const idCargaDocente = professor.idCargaDocente;

    const idEstado =
        professor.idEstado ??
        professor.estadoCarga?.id ??
        null;

    if (
        !action ||
        !this.reviewActions().some(
        item => item.id === action.id && !item.disabled
        ) ||
        this.submitting() ||
        idCargaDocente === null ||
        idEstado === null
    ) {
        return;
    }

    const idsDocumentosAprobados = this.pendingDocuments()
        .filter(file =>
        this.selectedDocumentIds().has(file.id)
        )
        .map(file => Number(file.id))
        .filter(id => Number.isFinite(id));

    const comentario =
        this.transitionComment().trim() || null;

    this.submitting.set(true);

    try {

        await firstValueFrom(
        this.service.reviewSupportDocuments(
            idCargaDocente,
            {
            idEstado,
            idEstadoDestino: action.id,
            idsDocumentosAprobados,

            observacionesDocumentos:
                this.pendingDocuments().flatMap(file => {

                const observacion =
                    this.notes().get(file.id)?.trim();

                return observacion
                    ? [{
                        idDocumento: Number(file.id),
                        observacion,
                    }]
                    : [];
                }),

            comentario,
            },
        ),
        );

        if (this.destroyRef.destroyed) {
        return;
        }

        this.pendingAction.set(null);
        this.reviewed.emit();

    } catch {

        if (!this.destroyRef.destroyed) {
        this.pendingAction.set(null);
        }

    } finally {

        if (!this.destroyRef.destroyed) {
        this.submitting.set(false);
        }
    }
  }

  formatFileSize(bytes: number): string {
    return formatSupportDocumentSize(bytes);
  }

  formatDocumentDate(value: string | null | undefined): string {
    return formatSupportDocumentDate(value);
  }

  canPreview(file: PublicSupportDocumentFile): boolean {
    return canPreviewSupportDocument(file.extension);
  }

  async viewFile(file: PublicSupportDocumentFile): Promise<void> {
    const idCargaDocente = this.professor().idCargaDocente;

    if (idCargaDocente == null || !file.id || !this.canPreview(file)) {
      return;
    }

    this.closePreview();

    const requestId = ++this.previewRequestId;

    this.previewFileName.set(file.nombre);
    this.previewLoading.set(true);
    this.previewError.set(null);
    this.previewOpen.set(true);

    try {
      const blob = await firstValueFrom(
        this.service.getSupportDocumentFile(idCargaDocente, file.id),
      );

      if (requestId !== this.previewRequestId || this.destroyRef.destroyed) {
        return;
      }

      if (!blob.size || !ALLOWED_PREVIEW_MIME_TYPES.has(blob.type)) {
        this.previewError.set(
          'El archivo no tiene un formato válido para visualizar.',
        );
        return;
      }

      this.previewObjectUrl = URL.createObjectURL(blob);
      this.previewUrl.set(
        this.sanitizer.bypassSecurityTrustResourceUrl(this.previewObjectUrl),
      );
    } catch {
      if (requestId === this.previewRequestId && !this.destroyRef.destroyed) {
        this.previewError.set('No fue posible visualizar el documento.');
      }
    } finally {
      if (requestId === this.previewRequestId && !this.destroyRef.destroyed) {
        this.previewLoading.set(false);
      }
    }
  }

  closePreview(): void {
    this.previewRequestId++;
    this.previewOpen.set(false);
    this.previewLoading.set(false);
    this.previewError.set(null);
    this.previewUrl.set(null);
    this.previewFileName.set('');
    this.revokePreviewUrl();
  }

  private revokePreviewUrl(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
  }

  async downloadFile(file: PublicSupportDocumentFile): Promise<void> {
    const idCargaDocente = this.professor().idCargaDocente;

    if (
      idCargaDocente == null ||
      !file.id ||
      this.downloadingFileId() !== null
    ) {
      return;
    }

    this.downloadingFileId.set(file.id);
    this.downloadError.set(null);

    try {
      const blob = await firstValueFrom(
        this.service.getSupportDocumentFile(idCargaDocente, file.id),
      );

      if (this.destroyRef.destroyed) {
        return;
      }

      if (!blob.size) {
        throw new Error('Archivo vacío');
      }

      const url = URL.createObjectURL(blob);

      try {
        triggerBrowserFileDownload(url, file.nombre);
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_REVOKE_DELAY_MS);
      }
    } catch {
      if (!this.destroyRef.destroyed) {
        this.downloadError.set('No fue posible descargar el documento.');
      }
    } finally {
      if (!this.destroyRef.destroyed) {
        this.downloadingFileId.set(null);
      }
    }
  }

  downloadPreview(): void {
    if (!this.previewObjectUrl || this.previewLoading()) {
      return;
    }

    triggerBrowserFileDownload(this.previewObjectUrl, this.previewFileName());
  }
}
