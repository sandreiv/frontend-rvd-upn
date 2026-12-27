import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { SidebarService } from '../../../core/service/sidebar-service';
import { Icon } from '../icon/icon';
import {
  FloatingActionItem,
  FloatingActionTone,
} from './floating-action-bar.types';

const DEFAULT_SELECTION_PREFIX = 'Selección:';
const DEFAULT_SINGULAR_LABEL = 'elemento';
const DEFAULT_PLURAL_LABEL = 'elementos';
const DEFAULT_CLEAR_TOOLTIP = 'Limpiar selección';

const DEFAULT_MAX_WIDTH_CLASS = 'max-w-5xl';

const DOCK_BASE_CLASS = 'floating-action-dock pointer-events-auto flex w-full flex-col gap-2 rounded-2xl border border-gray-200/90 bg-white/95 p-2.5 text-gray-800 ring-1 ring-gray-900/5 backdrop-blur-md sm:flex-row sm:items-center sm:gap-3 sm:px-3.5 sm:py-2 dark:border-gray-700/80 dark:bg-gray-900/95 dark:text-gray-100 dark:ring-white/10';

const ACTION_BASE_CLASS = 'inline-flex h-8 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial';

const ACTION_TONE_CLASSES: Record<FloatingActionTone, string> = {
  default: 'border border-gray-300 bg-white text-gray-700 shadow-theme-xs hover:border-gray-400 hover:bg-gray-50 hover:text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700 dark:hover:text-white',
  primary: 'bg-brand-500 text-white shadow-theme-xs hover:bg-brand-600',
  danger: 'border border-error-200 bg-error-50 text-error-700 hover:bg-error-100 dark:border-error-500/30 dark:bg-error-500/15 dark:text-error-300 dark:hover:bg-error-500/25',
};

@Component({
  selector: 'app-floating-action-bar',
  imports: [Icon],
  templateUrl: './floating-action-bar.html',
  styleUrl: './floating-action-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloatingActionBar {
  private readonly sidebarService = inject(SidebarService, { optional: true });
  private readonly isSidebarExpanded = toSignal(
    this.sidebarService?.isExpanded$ ?? of(false),
    { initialValue: false },
  );
  private readonly isSidebarHovered = toSignal(
    this.sidebarService?.isHovered$ ?? of(false),
    { initialValue: false },
  );

  readonly selectedCount = input(0);
  readonly selectionPrefix = input(DEFAULT_SELECTION_PREFIX);
  readonly selectionMeta = input<string | null>(null);
  readonly singularLabel = input(DEFAULT_SINGULAR_LABEL);
  readonly pluralLabel = input(DEFAULT_PLURAL_LABEL);
  readonly actions = input<FloatingActionItem[]>([]);
  readonly disabled = input(false);
  readonly clearable = input(true);
  readonly clearTooltip = input(DEFAULT_CLEAR_TOOLTIP);
  readonly clearOnEscape = input(false);
  readonly offsetForSidebar = input(true);
  readonly maxWidthClass = input(DEFAULT_MAX_WIDTH_CLASS);

  readonly clear = output<void>();
  readonly actionClick = output<FloatingActionItem>();

  readonly isVisible = computed(() => this.selectedCount() > 0);

  readonly dockClass = computed(() => {
    const maxWidth = this.maxWidthClass().trim();
    return maxWidth ? `${DOCK_BASE_CLASS} ${maxWidth}` : DOCK_BASE_CLASS;
  });

  readonly hasExpandedSidebar = computed(
    () =>
      this.offsetForSidebar() &&
      this.sidebarService != null &&
      (this.isSidebarExpanded() || this.isSidebarHovered()),
  );

  readonly hasCollapsedSidebar = computed(
    () =>
      this.offsetForSidebar() &&
      this.sidebarService != null &&
      !this.isSidebarExpanded() &&
      !this.isSidebarHovered(),
  );

  readonly selectionLabel = computed(() => {
    const count = this.selectedCount();
    const noun = count === 1 ? this.singularLabel() : this.pluralLabel();
    const prefix = this.selectionPrefix().trim();
    return prefix ? `${prefix} ${count} ${noun}` : `${count} ${noun}`;
  });

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (
      this.isVisible() &&
      this.clearOnEscape() &&
      this.clearable() &&
      !this.disabled()
    ) {
      this.clear.emit();
    }
  }

  actionButtonClass(action: FloatingActionItem): string {
    const tone: FloatingActionTone = action.tone ?? 'default';
    return `${ACTION_BASE_CLASS} ${ACTION_TONE_CLASSES[tone]}`;
  }

  onActionClick(action: FloatingActionItem): void {
    if (this.disabled() || action.disabled) {
      return;
    }

    this.actionClick.emit(action);
  }

  onClearClick(): void {
    if (this.disabled()) {
      return;
    }

    this.clear.emit();
  }
}
