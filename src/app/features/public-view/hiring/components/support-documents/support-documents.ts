import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { CollapsibleSection } from '../../../../../shared/components/form/collapsible-section/collapsible-section';

import { Icon } from '../../../../../shared/ui/icon/icon';

import {
    Badge,
} from '../../../../../shared/ui/badge/badge';

import {
    canPreviewSupportDocument,
    formatSupportDocumentSize,
} from '../../../../../shared/models/support-document-files.model';

import {
  PublicSupportDocumentCategory,
  PublicSupportDocumentFile,
  PublicSupportDocuments
} from '../../model/hiring.model';


interface SupportDocumentRow {
  codigo: string;
  nombre: string;
  obligatorio: boolean;
  archivos: PublicSupportDocumentFile[];
  habilitada: boolean;
}

export interface SupportDocumentsUploadRequest {
    codigoCategoria: string;
    archivos: File[];
}

@Component({
    selector: 'app-public-support-documents',

    imports: [
        CollapsibleSection,
        Icon,
        Badge,
    ],

    templateUrl: './support-documents.html',

    changeDetection:
        ChangeDetectionStrategy.OnPush,
})
export class SupportDocuments {

    readonly categories =
        input<PublicSupportDocumentCategory[]>(
            [],
        );

    readonly documents =
        input<PublicSupportDocuments | null>(
            null,
        );

    readonly loading =
        input(false);

    readonly error =
        input(false);

    readonly uploading =
        input(false);

    readonly deleting =
        input(false);

    readonly readOnly =
        input(false);

    readonly uploadProgress =
        input<string | null>(null);

    readonly uploadRequested =
        output<SupportDocumentsUploadRequest>();

    readonly viewRequested =
    output<PublicSupportDocumentFile>();

    readonly downloadRequested =
    output<PublicSupportDocumentFile>();

    readonly deleteRequested =
    output<PublicSupportDocumentFile>();

    readonly downloadingFileId =
    input<string | null>(null);

    readonly expanded =
        input(false);

    readonly expandedChange =
        output<boolean>();


    readonly rows = computed<
        SupportDocumentRow[]
    >(() => {

        const categorias =
            this.categories();

        const registradas =
            this.documents()?.categorias ?? [];

        /*
         * Indexamos las categorías que
         * tienen documentos registrados.
         */
        const documentosPorCategoria =
            new Map(
                registradas.map(
                    categoria => [
                        categoria.codigo,
                        categoria,
                    ],
                ),
            );


        const filasOficiales =
            categorias.map(
                categoria => {

                    const registrada =
                        documentosPorCategoria.get(
                            categoria.codigo,
                        );

                    return {
                        codigo:
                            categoria.codigo,

                        nombre:
                            categoria.nombre,

                        obligatorio:
                            categoria.obligatorio,

                        archivos:
                            registrada?.archivos ?? [],

                        habilitada: true,
                    };
                },
            );

        const codigosOficiales =
            new Set(
                categorias.map(
                    categoria =>
                        categoria.codigo,
                ),
            );

        const filasHistoricas =
            registradas
                .filter(
                    categoria =>
                        !codigosOficiales.has(
                            categoria.codigo,
                        ),
                )
                .map(
                    categoria => ({
                        codigo:
                            categoria.codigo,

                        nombre:
                            categoria.nombre,

                        obligatorio:
                            categoria.obligatorio,

                        archivos:
                            categoria.archivos ?? [],

                        habilitada: false,
                    }),
                );

        return [
            ...filasOficiales,
            ...filasHistoricas,
        ];
    });


    /*
     * Cantidad total de documentos
     * registrados en la contratación.
     */
    readonly totalFiles = computed(
        () =>
            this.rows().reduce(
                (total, categoria) =>
                    total +
                    categoria.archivos.length,
                0,
            ),
    );


    readonly mandatoryDocumentsMissing = computed(() => {

        if (
            this.loading() ||
            this.error() ||
            this.documents() === null
        ) {
            return [];
        }

        return this.rows()
            .filter(
                categoria =>
                    categoria.habilitada &&
                    categoria.obligatorio === true &&
                    !categoria.archivos.some(
                        archivo => this.isValidForMandatoryCompliance(archivo),
                    ),
            )
            .map(
                categoria => categoria.nombre,
            );
    });

    isApproved(archivo: PublicSupportDocumentFile): boolean {
        return archivo.aprobado;
    }

    // Verifica si la categoría permite agregar archivos

    canAddFiles(categoria: SupportDocumentRow): boolean {

        return categoria.habilitada &&
            !this.readOnly() &&
            (
                categoria.archivos.length === 0 ||
                categoria.archivos.some(
                    archivo => !archivo.aprobado,
                )
            );

    }


    canDelete(archivo: PublicSupportDocumentFile): boolean {
        return !this.readOnly() && !archivo.aprobado;
    }

    private isValidForMandatoryCompliance(
        archivo: PublicSupportDocumentFile,
    ): boolean {
        return !archivo.rechazado;
    }



    onExpandedChange(
        expanded: boolean,
    ): void {

        this.expandedChange.emit(
            expanded,
        );
    }


    onFilesSelected(
        event: Event,
        codigoCategoria: string,
    ): void {

        const input =
            event.target as HTMLInputElement;

        const archivos =
            Array.from(
                input.files ?? [],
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

        const categoria = this.rows().find(
            fila => fila.codigo === codigoCategoria,
        );

        if (!categoria || !this.canAddFiles(categoria)) {
            return;
        }

        this.uploadRequested.emit({
            codigoCategoria,
            archivos,
        });
    }


    formatFileSize(
        bytes: number,
    ): string {
        return formatSupportDocumentSize(bytes);
    }

    canPreview(
        archivo: PublicSupportDocumentFile,
    ): boolean {
        return canPreviewSupportDocument(archivo.extension);
    }

}
