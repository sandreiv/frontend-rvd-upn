import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';

import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';
import { Icon } from '../../../../../shared/ui/icon/icon';
import { Badge } from '../../../../../shared/ui/badge/badge';
import {
  MAX_ACTIVE_SUPPORT_DOCUMENTS_PER_CATEGORY,
  canPreviewSupportDocument,
  formatSupportDocumentDate,
  formatSupportDocumentSize,
  partitionSupportDocumentFiles,
} from '../../../../../shared/models/support-document-files.model';

import {
  PublicSupportDocumentCategory,
  PublicSupportDocumentFile,
  PublicSupportDocuments,
} from '../../model/hiring.model';

interface SupportDocumentRow {
  codigo: string;
  nombre: string;
  obligatorio: boolean;
  archivosVigentes: PublicSupportDocumentFile[];
  archivosRechazados: PublicSupportDocumentFile[];
  habilitada: boolean;
}

export interface SupportDocumentsUploadRequest {
  codigoCategoria: string;
  archivos: File[];
}

@Component({
  selector: 'app-public-support-documents',
  imports: [CollapsibleSection, Icon, Badge],
  templateUrl: './support-documents.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportDocuments {
  readonly categories = input<PublicSupportDocumentCategory[]>([]);
  readonly documents = input<PublicSupportDocuments | null>(null);
  readonly loading = input(false);
  readonly error = input(false);
  readonly uploading = input(false);
  readonly deleting = input(false);
  readonly readOnly = input(false);
  readonly uploadProgress = input<string | null>(null);
  readonly downloadingFileId = input<string | null>(null);
  readonly expanded = input(false);

  readonly uploadRequested = output<SupportDocumentsUploadRequest>();
  readonly viewRequested = output<PublicSupportDocumentFile>();
  readonly downloadRequested = output<PublicSupportDocumentFile>();
  readonly deleteRequested = output<PublicSupportDocumentFile>();
  readonly expandedChange = output<boolean>();

  readonly rows = computed<SupportDocumentRow[]>(() => {
    const categorias = this.categories();
    const registradas = this.documents()?.categorias ?? [];

    const documentosPorCategoria = new Map(
      registradas.map((categoria) => [categoria.codigo, categoria]),
    );

    const filasOficiales: SupportDocumentRow[] = categorias.map((categoria) => {
      const registrada = documentosPorCategoria.get(categoria.codigo);
      const { vigentes, rechazados } = partitionSupportDocumentFiles(
        registrada?.archivos ?? [],
      );

      return {
        codigo: categoria.codigo,
        nombre: categoria.nombre,
        obligatorio: categoria.obligatorio,
        archivosVigentes: vigentes,
        archivosRechazados: rechazados,
        habilitada: true,
      };
    });

    const codigosOficiales = new Set(
      categorias.map((categoria) => categoria.codigo),
    );

    const filasHistoricas: SupportDocumentRow[] = registradas
      .filter((categoria) => !codigosOficiales.has(categoria.codigo))
      .map((categoria) => {
        const { vigentes, rechazados } = partitionSupportDocumentFiles(
          categoria.archivos ?? [],
        );

        return {
          codigo: categoria.codigo,
          nombre: categoria.nombre,
          obligatorio: categoria.obligatorio,
          archivosVigentes: vigentes,
          archivosRechazados: rechazados,
          habilitada: false,
        };
      });

    return [...filasOficiales, ...filasHistoricas];
  });

  readonly totalFiles = computed(() =>
    this.rows().reduce(
      (total, categoria) => total + categoria.archivosVigentes.length,
      0,
    ),
  );

  readonly totalRejectedFiles = computed(() =>
    this.rows().reduce(
      (total, categoria) => total + categoria.archivosRechazados.length,
      0,
    ),
  );

  readonly mandatoryDocumentsMissing = computed(() => {
    if (this.loading() || this.error() || this.documents() === null) {
      return [];
    }

    return this.rows()
      .filter(
        (categoria) =>
          categoria.habilitada &&
          categoria.obligatorio === true &&
          categoria.archivosVigentes.length === 0,
      )
      .map((categoria) => categoria.nombre);
  });

  canDelete(archivo: PublicSupportDocumentFile): boolean {
    return !this.readOnly() && archivo.pendiente;
  }

  canUpload(categoria: SupportDocumentRow): boolean {
    return (
      categoria.habilitada &&
      !this.readOnly() &&
      categoria.archivosVigentes.length < MAX_ACTIVE_SUPPORT_DOCUMENTS_PER_CATEGORY
    );
  }

  isCategoryApproved(categoria: SupportDocumentRow): boolean {
    return (
      categoria.archivosVigentes.length > 0 &&
      categoria.archivosVigentes.every((archivo) => archivo.aprobado)
    );
  }

  onExpandedChange(expanded: boolean): void {
    this.expandedChange.emit(expanded);
  }

  onFilesSelected(event: Event, codigoCategoria: string): void {
    const input = event.target as HTMLInputElement;
    const archivos = Array.from(input.files ?? []).slice(
      0,
      MAX_ACTIVE_SUPPORT_DOCUMENTS_PER_CATEGORY,
    );
    input.value = '';

    if (
      archivos.length === 0 ||
      this.readOnly() ||
      this.uploading() ||
      this.deleting()
    ) {
      return;
    }

    const categoria = this.rows().find((fila) => fila.codigo === codigoCategoria);

    if (!categoria || !this.canUpload(categoria)) {
      return;
    }

    this.uploadRequested.emit({
      codigoCategoria,
      archivos,
    });
  }

  formatFileSize(bytes: number): string {
    return formatSupportDocumentSize(bytes);
  }

  formatDocumentDate(value: string | null | undefined): string {
    return formatSupportDocumentDate(value);
  }

  canPreview(archivo: PublicSupportDocumentFile): boolean {
    return canPreviewSupportDocument(archivo.extension);
  }
}
