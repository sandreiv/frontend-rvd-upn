import {
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  Input,
  Output,
  ViewChild,
} from '@angular/core';

import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

import flatpickr from 'flatpickr';

import { Spanish } from 'flatpickr/dist/l10n/es';

import { Label } from '../label/label';

@Component({
  selector: 'app-date-picker',
  imports: [Label],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatePicker),
      multi: true,
    },
  ],
  templateUrl: './date-picker.html',
  styleUrl: './date-picker.css',
})
export class DatePicker implements ControlValueAccessor {

  @Input() id!: string;

  @Input() mode:
    'single' | 'multiple' | 'range' | 'time' = 'single';

  @Input() defaultDate?: string | Date | string[] | Date[];

  @Input() label?: string;

  @Input() placeholder?: string;

  @Input() minDate?: string | Date;

  @Output() dateChange = new EventEmitter<any>();

  @ViewChild('dateInput', { static: false })
  dateInput!: ElementRef<HTMLInputElement>;

  private flatpickrInstance:
    flatpickr.Instance | undefined;

  private value = '';

  disabled = false;

  invalidDate = false;

  private onChange: (value: string) => void = () => {};

  private onTouched: () => void = () => {};

  // ==========================================
  // INICIALIZACIÓN DEL CALENDARIO
  // ==========================================

  ngAfterViewInit(): void {

    const initialValue =
      this.value || this.resolveDefaultDate(this.defaultDate);

    this.flatpickrInstance = flatpickr(
      this.dateInput.nativeElement,
      {
        mode: this.mode,

        static: false,

        appendTo: document.body,

        positionElement: this.dateInput.nativeElement,

        // Idioma español
        locale: Spanish,

        // Permitir escritura manual
        allowInput: this.mode === 'single',

        // Mantener el mismo calendario en dispositivos móviles
        disableMobile: true,

        // Selector desplegable de meses
        monthSelectorType: 'dropdown',

        // Formato de fecha utilizado por el backend
        dateFormat: 'Y-m-d',

        // Validación de fechas ingresadas manualmente
        parseDate: this.mode === 'single'
          ? this.parseDate
          : undefined,

        defaultDate: initialValue || undefined,

        minDate: this.minDate || undefined,

        errorHandler: (error) => {

          if (
            error.message.startsWith('Invalid date provided')
          ) {
            this.invalidDate = true;
          } else {
            console.warn(error);
          }

        },

        onChange: (selectedDates, dateStr, instance) => {

          if (dateStr) {
            this.invalidDate = false;
          }

          this.value = dateStr;

          this.onChange(dateStr);

          this.dateChange.emit({
            selectedDates,
            dateStr,
            instance,
          });

        },

        onClose: () => this.onTouched(),

      },
    );

    this.flatpickrInstance.calendarContainer
      .classList.add('app-date-picker-calendar');

    if (this.disabled) {
      this.flatpickrInstance.input.disabled = true;
    }

  }

  // ==========================================
  // DESTRUCCIÓN DEL CALENDARIO
  // ==========================================

  ngOnDestroy(): void {

    if (this.flatpickrInstance) {
      this.flatpickrInstance.destroy();
    }

  }

  // ==========================================
  // CONTROL VALUE ACCESSOR
  // ==========================================

  writeValue(value: string | null): void {

    this.invalidDate = false;

    this.value = value ?? '';

    if (!this.flatpickrInstance) {
      return;
    }

    if (!this.value) {
      this.flatpickrInstance.clear(false);
      return;
    }

    this.flatpickrInstance.setDate(
      this.value,
      false,
      'Y-m-d',
    );

  }

  registerOnChange(fn: (value: string) => void): void {

    this.onChange = fn;

  }

  registerOnTouched(fn: () => void): void {

    this.onTouched = fn;

  }

  setDisabledState(isDisabled: boolean): void {

    this.disabled = isDisabled;

    if (this.flatpickrInstance) {
      this.flatpickrInstance.input.disabled = isDisabled;
    }

  }

  // ==========================================
  // VALIDACIÓN DE FECHA MANUAL
  // ==========================================

  private parseDate(text: string): Date {

    const value = text.trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(NaN);
    }

    const date = new Date(value + 'T00:00:00');

    return Number.isFinite(date.getTime()) &&
      flatpickr.formatDate(date, 'Y-m-d') === value
        ? date
        : new Date(NaN);

  }

  // ==========================================
  // FORMATO AUTOMÁTICO DE FECHA AAAA-MM-DD
  // ==========================================

  onMaskedDateInput(input: HTMLInputElement): void {

    if (this.disabled || this.mode !== 'single') {
      return;
    }

    const raw = input.value;

    const cursor = input.selectionStart ?? raw.length;


    const before = raw
      .slice(0, cursor)
      .replace(/\D/g, '')
      .length;


    const digits = raw
      .replace(/\D/g, '')
      .slice(0, 8);


    const formatted = [
      digits.slice(0, 4),
      digits.slice(4, 6),
      digits.slice(6, 8),
    ]
      .filter(Boolean)
      .join('-');

    if (raw !== formatted) {
      input.value = formatted;
    }


    this.onDateInput(formatted);


    let position =
      before +
      Number(before > 4) +
      Number(before > 6);

    if (
      formatted[position] === '-' &&
      raw[cursor - 1] === '-'
    ) {
      position++;
    }

    input.setSelectionRange(position, position);

  }

  onDateInput(text: string): void {

    const picker = this.flatpickrInstance;

    if (
      !picker ||
      this.disabled ||
      this.mode !== 'single' ||
      text === this.value
    ) {
      return;
    }

    this.invalidDate = false;

    const date = this.parseDate(text);

    if (
      Number.isFinite(date.getTime()) &&
      picker.isEnabled(date)
    ) {

      picker.setDate(date, true);

      return;
    }

    if (this.value) {

      picker.clear(false);

      picker.input.value = text;

      this.value = '';

      this.onChange('');

      this.dateChange.emit({
        selectedDates: [],
        dateStr: '',
        instance: picker,
      });

    }

  }

  markTouched(): void {

    this.onTouched();

  }

  // ==========================================
  // FECHA PREDETERMINADA
  // ==========================================

  private resolveDefaultDate(
    defaultDate?: string | Date | string[] | Date[],
  ): string {

    if (!defaultDate) {
      return '';
    }

    if (typeof defaultDate === 'string') {
      return defaultDate;
    }

    if (Array.isArray(defaultDate) && defaultDate.length > 0) {

      return typeof defaultDate[0] === 'string'
        ? defaultDate[0]
        : this.toDateOnly(defaultDate[0] as Date);

    }

    if (defaultDate instanceof Date) {
      return this.toDateOnly(defaultDate);
    }

    return '';

  }

  private toDateOnly(value: Date): string {

    const year = value.getFullYear();

    const month = String(
      value.getMonth() + 1,
    ).padStart(2, '0');

    const day = String(
      value.getDate(),
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;

  }

}