import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from "@angular/core";
import { Icon } from "../icon/icon";
import { Option, Select } from "../../components/form/select/select";
import { Label } from "../../components/form/label/label";

@Component({
  selector: 'app-pagination',
  imports: [Icon, Select, Label],
  templateUrl: './pagination.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
})
export class Pagination {
  @Input() currentPage = 0;
  @Input() pageSize = 10;
  @Input() totalElements = 0;
  @Input() totalPages = 0;

  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  readonly pageSizeOptions: Option[] = [
    { value: '5', label: '5' },
    { value: '10', label: '10' },
    { value: '30', label: '30' },
    { value: '50', label: '50' },
    { value: '100', label: '100' },
  ]

  get startRecord(): number {
    return this.totalElements === 0
      ? 0
      : this.currentPage * this.pageSize + 1;
  }

  get endRecord(): number {
    return Math.min(
      (this.currentPage + 1) * this.pageSize,
      this.totalElements
    );
  }

  get pages(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;

    const visibleCount = Math.min(4, total);
    const start = Math.min(
      Math.max(0, current - 1),
      total - visibleCount
    );

    return Array.from(
      { length: visibleCount },
      (_, index) => start + index
    );
  }

  previousPage(): void {
    if (this.currentPage > 0) {
      this.pageChange.emit(this.currentPage - 1);
    }
  }

  nextPage(): void {
    if (this.currentPage < (this.totalPages - 1)) {
      this.pageChange.emit(this.currentPage + 1);
    }
  }

  goToPage(page: number): void {
    if ((page >= 0) && (page < this.totalPages) && (page !== this.currentPage)) {
      this.pageChange.emit(page);
    }
  }

  changePageSize(value: string): void {
    const newSize = Number(value);

    if (newSize > 0 && newSize !== this.pageSize) {
      this.pageSizeChange.emit(newSize);
    }
  }

  String(value: number): string {
    return String(value);
  }
}