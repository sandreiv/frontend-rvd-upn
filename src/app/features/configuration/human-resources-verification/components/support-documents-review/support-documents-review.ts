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

import {
  DomSanitizer,
  SafeResourceUrl,
} from '@angular/platform-browser';

import { Modal } from '../../../../../shared/ui/modal/modal';
import { Button } from '../../../../../shared/ui/button/button';
import { Badge } from '../../../../../shared/ui/badge/badge';
import { Icon } from '../../../../../shared/ui/icon/icon';

import {
  DocumentPreview,
} from '../../../../../shared/components/form/document-preview/document-preview';

import {
  CollapsibleSection,
} from '../../../../../shared/components/form/collapsible-section/collapsible-section';

import {
  ProfessorLoadItem,
  professorLoadDisplayName,
} from '../../../professor-preload/model/professor-load.model';

import {
  PublicSupportDocumentFile,
} from '../../../../public-view/hiring/model/hiring.model';

import {
  HumanResourcesVerificationService,
} from '../../data/human-resources-verification.service';

@Component({
  selector: 'app-support-documents-review',
  imports: [
    Modal,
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

  // ==========================================
  // DEPENDENCIAS
  // ==========================================

  private readonly service = inject(
    HumanResourcesVerificationService,
  );

  private readonly sanitizer = inject(DomSanitizer);

  private readonly destroyRef = inject(DestroyRef);

  // ==========================================
  // ENTRADAS Y SALIDAS
  // ==========================================

  readonly professor = input.required<ProfessorLoadItem>();

  readonly close = output<void>();

  // ==========================================
  // INFORMACIÓN DEL DOCENTE
  // ==========================================

  readonly professorName = computed(() =>
    professorLoadDisplayName(this.professor()),
  );

  readonly professorDocument = computed(() =>
    this.professor().documentoIdentidad?.trim() || '',
  );

  readonly currentStateName = computed(() =>
    this.professor().estadoCarga?.nombre?.trim()
      || 'Sin estado',
  );

  // ==========================================
  // CONSULTA DE DOCUMENTOS
  // ==========================================

  readonly documentsResource = rxResource({

    params: () =>
      this.professor().idCargaDocente ?? undefined,

    stream: ({ params }) =>
      this.service.getSupportDocuments(params),

  });

  readonly categories = computed(() =>

    this.documentsResource.hasValue()
      ? this.documentsResource.value().categorias
      : [],

  );

  // ==========================================
  // RESUMEN DOCUMENTAL
  // ==========================================

  readonly totalFiles = computed(() =>

    this.categories().reduce(
      (total, category) =>
        total + category.archivos.length,
      0,
    ),

  );

  readonly missingMandatoryDocuments = computed(() =>

    this.categories().filter(category =>
      category.obligatorio &&
      !category.archivos.length,
    ),

  );

    // Documentos aprobados

    readonly approvedFiles = computed(() =>

    this.categories()
        .flatMap(category => category.archivos)
        .filter(file => file.aprobado)
        .length,

    );

    // Documentos rechazados

    readonly rejectedFiles = computed(() =>

    this.categories()
        .flatMap(category => category.archivos)
        .filter(file => file.rechazado)
        .length,

    );

    // Cantidad de documentos pendientes

    readonly pendingFiles = computed(() =>

    this.pendingDocuments().length,

    );

  // ==========================================
  // VISUALIZACIÓN DE DOCUMENTOS
  // ==========================================

  readonly previewOpen = signal(false);

  readonly previewLoading = signal(false);

  readonly previewError = signal<string | null>(null);

  readonly previewFileName = signal('');

  readonly previewUrl =
    signal<SafeResourceUrl | null>(null);

  private previewObjectUrl: string | null = null;

  private previewRequestId = 0;

  // ==========================================
  // DESCARGA DE DOCUMENTOS
  // ==========================================

  readonly downloadingFileId =
    signal<string | null>(null);

  readonly downloadError =
    signal<string | null>(null);

  // ==========================================
  // CICLO DE VIDA
  // ==========================================

  constructor() {

    this.destroyRef.onDestroy(() => {

      this.previewRequestId++;

      this.revokePreviewUrl();

    });

  }

  // ==========================================
  // FORMATO DE ARCHIVOS
  // ==========================================

  formatFileSize(bytes: number): string {

    if (!Number.isFinite(bytes) || bytes < 0) {
      return '—';
    }

    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  }

  canPreview(
    file: PublicSupportDocumentFile,
  ): boolean {

    const extension = (file.extension ?? '')
      .trim()
      .toLowerCase()
      .replace(/^\./, '');

    return [
      'pdf',
      'png',
      'jpg',
      'jpeg',
    ].includes(extension);

  }

  // ==========================================
  // ABRIR VISOR DE DOCUMENTOS
  // ==========================================

  async viewFile(
    file: PublicSupportDocumentFile,
  ): Promise<void> {

    const idCargaDocente =
      this.professor().idCargaDocente;

    if (
      idCargaDocente == null ||
      !file.id ||
      !this.canPreview(file)
    ) {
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
        this.service.getSupportDocumentFile(
          idCargaDocente,
          file.id,
        ),
      );

      if (
        requestId !== this.previewRequestId ||
        this.destroyRef.destroyed
      ) {
        return;
      }

      const allowedTypes = [
        'application/pdf',
        'image/png',
        'image/jpeg',
      ];

      if (
        !blob.size ||
        !allowedTypes.includes(blob.type)
      ) {

        this.previewError.set(
          'El archivo no tiene un formato válido para visualizar.',
        );

        return;
      }

      this.previewObjectUrl =
        URL.createObjectURL(blob);

      this.previewUrl.set(
        this.sanitizer.bypassSecurityTrustResourceUrl(
          this.previewObjectUrl,
        ),
      );

    } catch {

      if (
        requestId === this.previewRequestId &&
        !this.destroyRef.destroyed
      ) {

        this.previewError.set(
          'No fue posible visualizar el documento.',
        );

      }

    } finally {

      if (
        requestId === this.previewRequestId &&
        !this.destroyRef.destroyed
      ) {

        this.previewLoading.set(false);

      }

    }

  }

  // ==========================================
  // CERRAR VISOR
  // ==========================================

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

      URL.revokeObjectURL(
        this.previewObjectUrl,
      );

      this.previewObjectUrl = null;

    }

  }

  // ==========================================
  // DESCARGAR DOCUMENTO
  // ==========================================

  async downloadFile(
    file: PublicSupportDocumentFile,
  ): Promise<void> {

    const idCargaDocente =
      this.professor().idCargaDocente;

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
        this.service.getSupportDocumentFile(
          idCargaDocente,
          file.id,
        ),
      );

      if (this.destroyRef.destroyed) {
        return;
      }

      if (!blob.size) {
        throw new Error('Archivo vacío');
      }

      const url = URL.createObjectURL(blob);

      try {

        this.saveFile(url, file.nombre);

      } finally {

        setTimeout(
          () => URL.revokeObjectURL(url),
          1000,
        );

      }

    } catch {

      if (!this.destroyRef.destroyed) {

        this.downloadError.set(
          'No fue posible descargar el documento.',
        );

      }

    } finally {

      if (!this.destroyRef.destroyed) {
        this.downloadingFileId.set(null);
      }

    }

  }

  // ==========================================
  // DESCARGAR DESDE EL VISOR
  // ==========================================

  downloadPreview(): void {

    if (
      !this.previewObjectUrl ||
      this.previewLoading()
    ) {
      return;
    }

    this.saveFile(
      this.previewObjectUrl,
      this.previewFileName(),
    );

  }

  private saveFile(
    url: string,
    fileName: string,
  ): void {

    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = fileName;

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

  }

  // ==========================================
// RESUMEN DE ACTIVIDADES
// ==========================================

readonly activityBlocks = computed(() =>
  this.professor().horasPorBloque ?? [],
);

readonly assignedHours = computed(() =>
  this.professor().horasAsignadas ?? 0,
);

// ==========================================
// SELECCIÓN DE DOCUMENTOS
// ==========================================

readonly selectedDocumentIds =
  signal<ReadonlySet<string>>(new Set());

readonly selectedDocumentCount = computed(() =>
  this.selectedDocumentIds().size,
);

readonly pendingDocuments = computed(() =>

  this.categories()
    .flatMap(category => category.archivos)
    .filter(file => file.pendiente),

);

readonly unselectedDocumentCount = computed(() =>
  this.pendingDocuments().filter(
    file => !this.selectedDocumentIds().has(file.id),
  ).length,
);

// ==========================================
// OBSERVACIONES
// ==========================================

readonly reviewObservation = signal('');


isDocumentSelected(
  file: PublicSupportDocumentFile,
): boolean {

  if (file.aprobado) {
    return true;
  }

  if (!file.pendiente) {
    return false;
  }

  return this.selectedDocumentIds()
    .has(file.id);

}

// ==========================================
// CAMBIAR SELECCIÓN
// ==========================================

onDocumentSelectionChange(
  file: PublicSupportDocumentFile,
  checked: boolean,
): void {

  if (!file.pendiente) {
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

// ==========================================
// ACTUALIZAR OBSERVACIÓN
// ==========================================

onObservationChange(value: string): void {

  this.reviewObservation.set(value);

}

}