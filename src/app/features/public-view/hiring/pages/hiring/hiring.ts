import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';

import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import {
  DomSanitizer,
  SafeResourceUrl,
} from '@angular/platform-browser';

import { DocumentPreview } from '../../../../../shared/components/form/document-preview/document-preview';
import { SectionFrame } from '../../../../../shared/ui/section-frame/section-frame';
import { NewModal } from '../../../../../shared/ui/new-modal/new-modal';
import { Button } from '../../../../../shared/ui/button/button';

import { HiringTable } from '../../components/hiring-table/hiring-table';
import { BasicInformation } from '../../components/basic-information/basic-information';
import { Activities } from '../../components/activities/activities';

import {
  SupportDocuments,
  type SupportDocumentsUploadRequest,
} from '../../components/support-documents/support-documents';

import { HiringService } from '../../data/hiring.service';
import { NotificationService } from '../../../../../core/service/notification-service';

import {
  PublicBasicInformation,
  PublicHiringRecord,
  PublicActivitiesResponse,
  PublicSupportDocumentCategory,
  PublicSupportDocuments,
  PublicSupportDocumentFile,
  PublicNextState,
  PublicLoadStateTransition,
} from '../../model/hiring.model';

@Component({
  selector: 'app-hiring',
  imports: [
    SectionFrame,
    HiringTable,
    BasicInformation,
    Activities,
    SupportDocuments,
    DocumentPreview,
    NewModal,
    Button,
  ],
  templateUrl: './hiring.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hiring {

  private readonly hiringService = inject(HiringService);
  private readonly notificationService = inject(NotificationService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  // ==========================================
  // CONTRATACIONES
  // ==========================================

  readonly selectedHiringRecord =
    signal<PublicHiringRecord | null>(null);


  readonly selectedHiringKeys =
    signal<string[]>([]);

  readonly stateTransitionPending = signal<{
    request: PublicLoadStateTransition;
    state: PublicNextState;
  } | null>(null);

  readonly stateTransitionComment = signal('');

  readonly stateTransitionBusy = signal(false);

  readonly hiringRecordsRefreshRequired = signal(false);

  readonly stateTransitionDisabled = computed(
    () =>
      this.stateTransitionBusy() ||
      this.hiringRecordsRefreshRequired() ||
      this.nextStatesResource.isLoading() ||
      !!this.nextStatesResource.error() ||
      this.supportDocumentsLoading() ||
      this.supportDocumentsUploading() ||
      this.supportDocumentDeletingFileId() !== null ||
      this.supportDocumentPendingDeletion() !== null,
  );

  readonly documentEditsBlocked = computed(
    () =>
      this.selectedHiringRecord()?.puedeGestionar !== true ||
      this.stateTransitionBusy() ||
      this.stateTransitionPending() !== null ||
      this.hiringRecordsRefreshRequired(),
  );

  private hiringSelectionRequestId = 0;

  readonly hiringRecordsResource = rxResource({
    stream: () => this.hiringService.listHiringRecords(),
    defaultValue: [] as PublicHiringRecord[],
  });

  readonly hiringRecords = computed(() =>
    this.hiringRecordsResource.hasValue()
      ? this.hiringRecordsResource.value()
      : [],
  );

  readonly emptyMessage = computed(() => {

    if (this.hiringRecordsResource.isLoading()) {
      return 'Cargando contrataciones...';
    }

    if (this.hiringRecordsResource.error()) {
      return 'No fue posible cargar las contrataciones del docente.';
    }

    return 'No tienes contrataciones disponibles para iniciar el plan de trabajo.';
  });

  // ==========================================
  // INFORMACIÓN BÁSICA
  // ==========================================

  readonly basicInformation =
    signal<PublicBasicInformation | null>(null);

  readonly isLoadingBasicInformation = signal(false);

  readonly basicInformationError = signal(false);

  // ==========================================
  // ACTIVIDADES
  // ==========================================

  readonly activities =
  signal<PublicActivitiesResponse | null>(null);

  readonly activitiesLoading = signal(false);

  readonly activitiesLoadError = signal(false);

  readonly activitiesExpanded = signal(false);

  private readonly activitiesLoadedForId =
    signal<number | null>(null);

  // ==========================================
  // DOCUMENTOS DE SOPORTE
  // ==========================================

  readonly supportDocumentCategories =
    signal<PublicSupportDocumentCategory[]>([]);

  readonly supportDocuments =
    signal<PublicSupportDocuments | null>(null);

  readonly supportDocumentsLoading = signal(false);

  readonly supportDocumentsLoadError = signal(false);

  readonly supportDocumentsExpanded = signal(false);

  readonly supportDocumentsUploading = signal(false);

  readonly supportDocumentsUploadProgress =
    signal<string | null>(null);

  private readonly supportDocumentsLoadedForId =
    signal<number | null>(null);

  private supportDocumentsRequestSequence = 0;

  // ==========================================
  // ELIMINACIÓN DE DOCUMENTOS
  // ==========================================

  readonly supportDocumentPendingDeletion = signal<{
    archivo: PublicSupportDocumentFile;
    idCargaDocente: number;
  } | null>(null);

  readonly supportDocumentDeletingFileId =
    signal<string | null>(null);

  // ==========================================
  // TRANSICIONES DE ESTADO
  // ==========================================

  readonly nextStatesResource = rxResource({
    params: () => {

      const record = this.selectedHiringRecord();

      if (
        !record ||
        !record.puedeGestionar ||
        this.stateTransitionBusy() ||
        this.hiringRecordsRefreshRequired() ||
        this.supportDocumentsUploading() ||
        this.supportDocumentDeletingFileId() !== null
      ) {
        return undefined;
      }

      return {
        idCargaDocente: record.idCargaDocente,
        idEstado: record.idEstado,
      };
    },

    stream: ({ params }) =>
      this.hiringService.listNextStates(
        params.idCargaDocente,
      ),

    defaultValue: [] as PublicNextState[],
  });

  readonly nextStates = computed(() => {

    if (
      !this.selectedHiringRecord()?.puedeGestionar ||
      this.stateTransitionBusy() ||
      this.hiringRecordsRefreshRequired() ||
      this.supportDocumentsUploading() ||
      this.supportDocumentDeletingFileId() !== null ||
      this.nextStatesResource.isLoading() ||
      this.nextStatesResource.error()
    ) {
      return [];
    }

    const states = this.nextStatesResource.hasValue()
      ? this.nextStatesResource.value()
      : [];

    return [...states].sort(
      (a, b) =>
        (Number.parseInt(a.orden ?? '', 10) || 0) -
        (Number.parseInt(b.orden ?? '', 10) || 0),
    );

  });


    // ==========================================
  // VISOR DE DOCUMENTOS
  // ==========================================

  readonly supportDocumentPreviewOpen = signal(false);

  readonly supportDocumentPreviewLoading = signal(false);

  readonly supportDocumentPreviewError =
    signal<string | null>(null);

  readonly supportDocumentPreviewUrl =
    signal<SafeResourceUrl | null>(null);

  readonly supportDocumentPreviewFileName =
    signal('Documento');

  readonly supportDocumentDownloadingFileId =
    signal<string | null>(null);

  private supportDocumentPreviewObjectUrl: string | null = null;

  private supportDocumentPreviewRequestId = 0;

  // ==========================================
  // CONSTRUCTOR
  // ==========================================

  constructor() {

    this.destroyRef.onDestroy(() => {

      this.supportDocumentPreviewRequestId++;

      this.revokeSupportDocumentPreviewUrl();

    });
  }

  async onRefreshRecords(): Promise<void> {

    if (
      this.stateTransitionBusy() ||
      this.stateTransitionPending() !== null ||
      this.supportDocumentsUploading() ||
      this.supportDocumentDeletingFileId() !== null ||
      this.supportDocumentPendingDeletion() !== null
    ) {
      return;
    }

    this.stateTransitionBusy.set(true);

    try {

      await this.refreshHiringRecords();

    } catch {

      this.notificationService.warning(
        'No fue posible actualizar las contrataciones. Intenta nuevamente.',
        'Contratación docente',
      );

    } finally {

      this.stateTransitionBusy.set(false);

    }
  }

  private async refreshHiringRecords(): Promise<void> {

    this.hiringRecordsRefreshRequired.set(true);

    const records = await firstValueFrom(
      this.hiringService.listHiringRecords(),
    );

    this.hiringRecordsResource.set(records);

    const selectedId =
      this.selectedHiringRecord()?.idCargaDocente;

    if (selectedId != null) {

      const updatedRecord = records.find(
        record => record.idCargaDocente === selectedId,
      );

      if (updatedRecord) {

        this.selectedHiringRecord.set(updatedRecord);

      } else {

        await this.onStartProcess(null);

      }
    }

    this.hiringRecordsRefreshRequired.set(false);

  }

  async onStartProcess(
    record: PublicHiringRecord | null,
  ): Promise<void> {

    const requestId = ++this.hiringSelectionRequestId;

    this.selectedHiringRecord.set(record);
    this.selectedHiringKeys.set(
      record ? [String(record.idCargaDocente)] : [],
    );

    // Restablecer actividades.

    this.activitiesExpanded.set(false);
    this.activities.set(null);
    this.activitiesLoadError.set(false);
    this.activitiesLoading.set(false);
    this.activitiesLoadedForId.set(null);

    // Restablecer documentos de soporte.

    this.supportDocumentsRequestSequence++;

    this.supportDocumentsExpanded.set(false);
    this.supportDocuments.set(null);
    this.supportDocumentCategories.set([]);
    this.supportDocumentsLoading.set(false);
    this.supportDocumentsLoadError.set(false);
    this.supportDocumentsLoadedForId.set(null);
    this.supportDocumentPendingDeletion.set(null);
    this.supportDocumentDeletingFileId.set(null);

    this.closeSupportDocumentPreview();

    this.supportDocumentDownloadingFileId.set(null);
    this.supportDocumentsUploading.set(false);
    this.supportDocumentsUploadProgress.set(null);

    // Consultar información básica.

    this.basicInformation.set(null);
    this.basicInformationError.set(false);
    this.isLoadingBasicInformation.set(false);

    if (!record) {
      return;
    }

    this.isLoadingBasicInformation.set(true);

    try {

      const information = await firstValueFrom(
        this.hiringService.getBasicInformation(
          record.idCargaDocente,
        ),
      );

      if (requestId === this.hiringSelectionRequestId) {

        this.basicInformation.set(information);

      }

    } catch {

      if (requestId === this.hiringSelectionRequestId) {

        this.basicInformationError.set(true);

      }

    } finally {

      if (requestId === this.hiringSelectionRequestId) {

        this.isLoadingBasicInformation.set(false);

      }
    }
  }

  onSelectedHiringKeysChange(
    keys: string[],
  ): void {

    this.selectedHiringKeys.set(keys);

    if (keys.length === 0) {

      void this.onStartProcess(null);

    }
  }

  // ==========================================
  // CAMBIO DE ESTADO DE LA CONTRATACIÓN
  // ==========================================

  onRequestStateTransition(
    state: PublicNextState,
  ): void {

    const record = this.selectedHiringRecord();

    if (
      !record ||
      this.stateTransitionDisabled() ||
      this.stateTransitionPending() !== null
    ) {
      return;
    }

    const estadoPermitido = this.nextStates().some(
      item => item.id === state.id,
    );

    if (!estadoPermitido) {
      return;
    }

    this.stateTransitionComment.set('');

    this.stateTransitionPending.set({
      request: {
        idCargaDocente: record.idCargaDocente,
        idEstado: record.idEstado,
        idEstadoDestino: state.id,
        comentario: null,
      },
      state,
    });

  }

  onStateTransitionCommentInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.stateTransitionComment.set(target.value ?? '');
  }

  closeStateTransitionModal(): void {

    if (this.stateTransitionBusy()) {
      return;
    }

    this.stateTransitionPending.set(null);
    this.stateTransitionComment.set('');

  }

  async confirmStateTransition(): Promise<void> {

    const pending = this.stateTransitionPending();
    const record = this.selectedHiringRecord();

    if (
      !pending ||
      !record ||
      this.stateTransitionDisabled() ||
      pending.request.idCargaDocente !== record.idCargaDocente ||
      pending.request.idEstado !== record.idEstado
    ) {
      return;
    }

    const estadoPermitido = this.nextStates().some(
      item => item.id === pending.request.idEstadoDestino,
    );

    if (!estadoPermitido) {
      return;
    }

    this.stateTransitionBusy.set(true);

    try {

      try {

        const comentario = this.stateTransitionComment().trim() || null;

        await firstValueFrom(
          this.hiringService.changeLoadState({
            ...pending.request,
            comentario,
          }),
        );

        this.notificationService.success(
          'El estado de la contratación fue actualizado correctamente.',
          'Plan de trabajo',
        );

      } catch {

        this.notificationService.warning(
          'No fue posible confirmar el resultado de la operación. Se consultará nuevamente el estado de la contratación.',
          'Plan de trabajo',
        );

      }

      this.stateTransitionPending.set(null);
      this.stateTransitionComment.set('');

      try {

        await this.refreshHiringRecords();

      } catch {

        this.notificationService.warning(
          'Debes actualizar las contrataciones antes de realizar otra acción.',
          'Contratación docente',
        );

      }

    } finally {

      this.stateTransitionBusy.set(false);

    }

  }

  // ==========================================
  // ACTIVIDADES
  // ==========================================

  async onActivitiesExpandedChange(
    expanded: boolean,
  ): Promise<void> {

    this.activitiesExpanded.set(expanded);

    if (!expanded) {
      return;
    }

    const record = this.selectedHiringRecord();

    if (!record) {
      return;
    }

    if (
      this.activitiesLoadedForId() === record.idCargaDocente
    ) {
      return;
    }

    await this.loadActivities(record.idCargaDocente);

  }

  private async loadActivities(
    idCargaDocente: number,
  ): Promise<void> {

    this.activitiesLoading.set(true);
    this.activitiesLoadError.set(false);
    this.activities.set(null);

    try {

      const response = await firstValueFrom(
        this.hiringService.getActivities(idCargaDocente),
      );

      if (
        this.selectedHiringRecord()?.idCargaDocente !==
        idCargaDocente
      ) {
        return;
      }

      this.activities.set(response ?? null);

      this.activitiesLoadedForId.set(idCargaDocente);

    } catch {

      if (
        this.selectedHiringRecord()?.idCargaDocente ===
        idCargaDocente
      ) {

        this.activitiesLoadError.set(true);

      }

    } finally {

      if (
        this.selectedHiringRecord()?.idCargaDocente ===
        idCargaDocente
      ) {

        this.activitiesLoading.set(false);

      }
    }
  }

  // ==========================================
  // DOCUMENTOS DE SOPORTE
  // ==========================================

  async onSupportDocumentsExpandedChange(
    expanded: boolean,
  ): Promise<void> {

    this.supportDocumentsExpanded.set(expanded);

    if (!expanded) {
      return;
    }

    const record = this.selectedHiringRecord();

    if (!record) {
      return;
    }

    if (this.supportDocumentsLoading()) {
      return;
    }

    if (
      this.supportDocumentsLoadedForId() ===
      record.idCargaDocente
    ) {
      return;
    }

    await this.loadSupportDocuments(record.idCargaDocente);

  }

  private async loadSupportDocuments(
    idCargaDocente: number,
  ): Promise<void> {

    const requestSequence =
      ++this.supportDocumentsRequestSequence;

    this.supportDocumentsLoading.set(true);
    this.supportDocumentsLoadError.set(false);
    this.supportDocuments.set(null);
    this.supportDocumentCategories.set([]);

    try {

      const [categories, documents] = await Promise.all([

        firstValueFrom(
          this.hiringService.getSupportDocumentCategories(),
        ),

        firstValueFrom(
          this.hiringService.getSupportDocuments(
            idCargaDocente,
          ),
        ),

      ]);

      if (
        requestSequence !== this.supportDocumentsRequestSequence ||
        this.selectedHiringRecord()?.idCargaDocente !==
          idCargaDocente
      ) {
        return;
      }

      this.supportDocumentCategories.set(categories ?? []);

      this.supportDocuments.set(documents ?? null);

      this.supportDocumentsLoadedForId.set(idCargaDocente);

    } catch {

      if (
        requestSequence === this.supportDocumentsRequestSequence &&
        this.selectedHiringRecord()?.idCargaDocente ===
          idCargaDocente
      ) {

        this.supportDocumentsLoadError.set(true);

      }

    } finally {

      if (
        requestSequence === this.supportDocumentsRequestSequence &&
        this.selectedHiringRecord()?.idCargaDocente ===
          idCargaDocente
      ) {

        this.supportDocumentsLoading.set(false);

      }
    }
  }

  // ==========================================
  // CARGA DE DOCUMENTOS
  // ==========================================

  async onUploadSupportDocuments(
    request: SupportDocumentsUploadRequest,
  ): Promise<void> {

    const record = this.selectedHiringRecord();

    if (
      !record ||
      this.documentEditsBlocked() ||
      this.supportDocumentsUploading() ||
      this.supportDocumentDeletingFileId() !== null ||
      request.archivos.length === 0
    ) {
      return;
    }

    const idCargaDocente = record.idCargaDocente;

    const requestSequence =
      this.supportDocumentsRequestSequence;

    const { codigoCategoria, archivos } = request;

    const BATCH_SIZE = 10;

    let archivosGuardados = 0;

    const isCurrentRequest = () =>
      requestSequence === this.supportDocumentsRequestSequence &&
      this.selectedHiringRecord()?.idCargaDocente === idCargaDocente;

    this.supportDocumentsUploading.set(true);

    this.supportDocumentsUploadProgress.set(
      `0 de ${archivos.length} archivos guardados`,
    );

    try {

      for (
        let index = 0;
        index < archivos.length;
        index += BATCH_SIZE
      ) {

        const lote = archivos.slice(
          index,
          index + BATCH_SIZE,
        );

        const resultado = await firstValueFrom(
          this.hiringService.uploadSupportDocuments(
            idCargaDocente,
            codigoCategoria,
            lote,
          ),
        );

        archivosGuardados += lote.length;

        if (!isCurrentRequest()) {
          return;
        }

        this.supportDocuments.set(resultado);

        this.supportDocumentsLoadedForId.set(idCargaDocente);

        this.supportDocumentsUploadProgress.set(
          `${archivosGuardados} de ${archivos.length} archivos guardados`,
        );

      }

      // if (isCurrentRequest()) {
      //
      //   this.notificationService.success(
      //     `Se cargaron correctamente ${archivosGuardados} documentos.`,
      //     'Documentos de soporte',
      //   );
      //
      // }

    } catch {

      if (isCurrentRequest()) {

        try {

          const documentosActualizados = await firstValueFrom(
            this.hiringService.getSupportDocuments(
              idCargaDocente,
            ),
          );

          if (isCurrentRequest()) {

            this.supportDocuments.set(documentosActualizados);

          }

        } catch {
          // Se conserva la información disponible.
        }

        if (isCurrentRequest()) {

          this.notificationService.error(
            archivosGuardados > 0
              ? `La carga se interrumpió. Se confirmaron ${archivosGuardados} de ${archivos.length} archivos. Revisa los documentos registrados antes de reintentar.`
              : 'No fue posible completar la carga. Revisa los documentos registrados antes de reintentar.',
            'Documentos de soporte',
          );

        }
      }

    } finally {

      if (isCurrentRequest()) {

        this.supportDocumentsUploading.set(false);

        this.supportDocumentsUploadProgress.set(null);

      }
    }
  }

  // ==========================================
  // VISUALIZACIÓN DE DOCUMENTOS
  // ==========================================

  async onViewSupportDocument(
    archivo: PublicSupportDocumentFile,
  ): Promise<void> {

    const record = this.selectedHiringRecord();

    if (!record) {
      return;
    }

    this.closeSupportDocumentPreview();

    const requestId =
      ++this.supportDocumentPreviewRequestId;

    const idCargaDocente = record.idCargaDocente;

    const documentRequestSequence =
      this.supportDocumentsRequestSequence;

    const extension = (archivo.extension ?? '')
      .replace('.', '')
      .trim()
      .toLowerCase();

    const mimeTypes: Record<string, string> = {

      pdf: 'application/pdf',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',

    };

    const expectedMimeType = mimeTypes[extension];

    if (!expectedMimeType) {
      return;
    }

    this.supportDocumentPreviewFileName.set(archivo.nombre);
    this.supportDocumentPreviewError.set(null);
    this.supportDocumentPreviewUrl.set(null);
    this.supportDocumentPreviewLoading.set(true);
    this.supportDocumentPreviewOpen.set(true);

    const isCurrentRequest = () =>
      requestId === this.supportDocumentPreviewRequestId &&
      documentRequestSequence === this.supportDocumentsRequestSequence &&
      this.selectedHiringRecord()?.idCargaDocente === idCargaDocente;

    try {

      const blob = await firstValueFrom(
        this.hiringService.getSupportDocumentFile(
          idCargaDocente,
          archivo.id,
        ),
      );

      if (!isCurrentRequest()) {
        return;
      }

      const responseMimeType = blob.type
        .split(';')[0]
        .trim()
        .toLowerCase();

      if (responseMimeType !== expectedMimeType) {

        this.supportDocumentPreviewError.set(
          'El formato del documento no permite su previsualización.',
        );

        return;
      }

      const objectUrl = URL.createObjectURL(blob);

      this.supportDocumentPreviewObjectUrl = objectUrl;

      this.supportDocumentPreviewUrl.set(
        this.sanitizer.bypassSecurityTrustResourceUrl(
          objectUrl,
        ),
      );

    } catch {

      if (isCurrentRequest()) {

        this.supportDocumentPreviewError.set(
          'No fue posible recuperar el documento solicitado.',
        );

      }

    } finally {

      if (isCurrentRequest()) {

        this.supportDocumentPreviewLoading.set(false);

      }
    }
  }

  closeSupportDocumentPreview(): void {

    this.supportDocumentPreviewRequestId++;

    this.supportDocumentPreviewOpen.set(false);
    this.supportDocumentPreviewLoading.set(false);
    this.supportDocumentPreviewError.set(null);
    this.supportDocumentPreviewUrl.set(null);

    this.revokeSupportDocumentPreviewUrl();

  }

  private revokeSupportDocumentPreviewUrl(): void {

    if (this.supportDocumentPreviewObjectUrl) {

      URL.revokeObjectURL(
        this.supportDocumentPreviewObjectUrl,
      );

      this.supportDocumentPreviewObjectUrl = null;

    }
  }

  // ==========================================
  // DESCARGA DE DOCUMENTOS
  // ==========================================

  async onDownloadSupportDocument(
    archivo: PublicSupportDocumentFile,
  ): Promise<void> {

    const record = this.selectedHiringRecord();

    if (
      !record ||
      this.supportDocumentDownloadingFileId()
    ) {
      return;
    }

    const idCargaDocente = record.idCargaDocente;

    const requestSequence =
      this.supportDocumentsRequestSequence;

    this.supportDocumentDownloadingFileId.set(archivo.id);

    const isCurrentRequest = () =>
      requestSequence === this.supportDocumentsRequestSequence &&
      this.selectedHiringRecord()?.idCargaDocente === idCargaDocente;

    try {

      const blob = await firstValueFrom(
        this.hiringService.getSupportDocumentFile(
          idCargaDocente,
          archivo.id,
        ),
      );

      if (!isCurrentRequest()) {
        return;
      }

      const objectUrl = URL.createObjectURL(blob);

      const anchor = document.createElement('a');

      anchor.href = objectUrl;

      anchor.download = archivo.nombre;

      document.body.appendChild(anchor);

      anchor.click();

      anchor.remove();

      setTimeout(() => {

        URL.revokeObjectURL(objectUrl);

      }, 30000);

    } catch {

      if (isCurrentRequest()) {

        this.notificationService.error(
          'No fue posible descargar el documento.',
          'Documentos de soporte',
        );

      }

    } finally {

      if (isCurrentRequest()) {

        this.supportDocumentDownloadingFileId.set(null);

      }
    }
  }

  downloadSupportDocumentPreview(): void {

    const objectUrl = this.supportDocumentPreviewObjectUrl;

    if (
      !objectUrl ||
      this.supportDocumentPreviewLoading()
    ) {
      return;
    }

    const anchor = document.createElement('a');

    anchor.href = objectUrl;

    anchor.download = this.supportDocumentPreviewFileName();

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

  }

  // ==========================================
  // ELIMINACIÓN DE DOCUMENTOS
  // ==========================================

  onRequestDeleteSupportDocument(
    archivo: PublicSupportDocumentFile,
  ): void {

    const record = this.selectedHiringRecord();

    if (
      !record ||
      this.documentEditsBlocked() ||
      this.supportDocumentsUploading() ||
      this.supportDocumentDeletingFileId() !== null
    ) {
      return;
    }

    const archivoRegistrado =
      this.supportDocuments()?.categorias.some(
        categoria =>
          categoria.archivos.some(
            documento => documento.id === archivo.id,
          ),
      ) ?? false;

    if (!archivoRegistrado) {
      return;
    }

    this.supportDocumentPendingDeletion.set({

      archivo,

      idCargaDocente: record.idCargaDocente,

    });
  }

  closeSupportDocumentDeleteModal(): void {

    if (this.supportDocumentDeletingFileId() !== null) {
      return;
    }

    this.supportDocumentPendingDeletion.set(null);

  }

  async confirmDeleteSupportDocument(): Promise<void> {

    const pending = this.supportDocumentPendingDeletion();

    const record = this.selectedHiringRecord();

    if (
      !pending ||
      !record ||
      this.documentEditsBlocked() ||
      this.supportDocumentsUploading() ||
      this.supportDocumentDeletingFileId() !== null ||
      record.idCargaDocente !== pending.idCargaDocente
    ) {
      return;
    }

    const { archivo, idCargaDocente } = pending;

    const requestSequence =
      this.supportDocumentsRequestSequence;

    const isCurrentRequest = () =>
      requestSequence === this.supportDocumentsRequestSequence &&
      this.selectedHiringRecord()?.idCargaDocente === idCargaDocente;

    this.supportDocumentDeletingFileId.set(archivo.id);

    try {

      const resultado = await firstValueFrom(
        this.hiringService.deleteSupportDocumentFile(
          idCargaDocente,
          archivo.id,
        ),
      );

      if (!isCurrentRequest()) {
        return;
      }

      this.supportDocuments.set(resultado);

      this.supportDocumentsLoadedForId.set(idCargaDocente);

      if (this.supportDocumentPreviewOpen()) {

        this.closeSupportDocumentPreview();

      }

      // this.notificationService.success(
      //   'El documento fue eliminado correctamente.',
      //   'Documentos de soporte',
      // );

    } catch {

      if (!isCurrentRequest()) {
        return;
      }

      try {

        const documentosActualizados = await firstValueFrom(
          this.hiringService.getSupportDocuments(
            idCargaDocente,
          ),
        );

        if (isCurrentRequest()) {

          this.supportDocuments.set(documentosActualizados);

          this.supportDocumentsLoadedForId.set(idCargaDocente);

        }

      } catch {

        if (isCurrentRequest()) {

          this.supportDocumentsLoadedForId.set(null);

        }
      }

      if (isCurrentRequest()) {

        this.notificationService.error(
          'No fue posible confirmar la eliminación. Revisa los documentos registrados antes de intentar nuevamente.',
          'Documentos de soporte',
        );

      }

    } finally {

      if (isCurrentRequest()) {

        this.supportDocumentDeletingFileId.set(null);

        this.supportDocumentPendingDeletion.set(null);

      }
    }
  }
}
