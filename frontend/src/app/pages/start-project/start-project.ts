import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { LeadEnquiry, LeadEnquiryService } from '../../shared/services/lead-enquiry.service';
import { WhatsAppService } from '../../shared/services/whatsapp.service';

function optionalHttpUrl(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? null : { url: true };
  } catch {
    return { url: true };
  }
}

function atLeastOneService(control: AbstractControl<string[]>): ValidationErrors | null {
  return control.value.length ? null : { required: true };
}

function createSubmissionId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

@Component({
  selector: 'app-start-project',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './start-project.html',
})
export class StartProject {
  private readonly changeDetector = inject(ChangeDetectorRef);
  constructor(
    private readonly enquiries: LeadEnquiryService,
    readonly whatsapp: WhatsAppService,
  ) {}

  readonly services = ['Website Development', 'UI/UX Design', 'E-commerce Setup', 'SEO Setup', 'Website Maintenance', 'Custom Development'];
  readonly projectTypes = ['Business Website', 'E-commerce Website', 'Landing Page', 'Web Application', 'Website Redesign', 'Other'];
  readonly budgets = ['Below ₹10,000', '₹10,000 – ₹25,000', '₹25,000 – ₹50,000', '₹50,000 – ₹1,00,000', '₹1,00,000+'];
  readonly timelines = ['Immediately', 'Within 2 Weeks', 'Within 1 Month', 'Just Exploring'];
  readonly stepTitles = ['Your details', 'Project details', 'Budget & timeline', 'Tell us more'];
  readonly form = new FormGroup({
    website: new FormControl('', { nonNullable: true }),
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    companyName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(160)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(254)] }),
    whatsappNumber: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\+?[\d\s().-]{7,24}$/)] }),
    projectType: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    services: new FormControl<string[]>([], { nonNullable: true, validators: [atLeastOneService] }),
    estimatedBudget: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    projectTimeline: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    projectDescription: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(20), Validators.maxLength(3000)] }),
    problemToSolve: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(15), Validators.maxLength(2000)] }),
    referenceUrl: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(2048), optionalHttpUrl] }),
    consentToContact: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });

  currentStep = 0;
  isSubmitting = false;
  submitted = false;
  submitError = '';
  stepError = '';
  emailNotificationSent = false;
  private readonly submissionId = createSubmissionId();

  readonly stepFields: string[][] = [
    ['fullName', 'companyName', 'email', 'whatsappNumber'],
    ['projectType', 'services'],
    ['estimatedBudget', 'projectTimeline'],
    ['projectDescription', 'problemToSolve', 'referenceUrl', 'consentToContact'],
  ];

  nextStep(): void {
    const fields = this.stepFields[this.currentStep];
    fields.forEach((field) => this.form.get(field)?.markAsTouched());
    if (fields.some((field) => this.form.get(field)?.invalid)) {
      this.stepError = 'Please complete the highlighted required details to continue.';
      return;
    }
    this.stepError = '';
    this.submitError = '';
    this.currentStep = Math.min(this.currentStep + 1, this.stepTitles.length - 1);
  }

  previousStep(): void {
    this.submitError = '';
    this.stepError = '';
    this.currentStep = Math.max(0, this.currentStep - 1);
  }

  toggleService(service: string, checked: boolean): void {
    const selected = this.form.controls.services.value;
    this.form.controls.services.setValue(checked ? [...selected, service] : selected.filter((item) => item !== service));
    this.form.controls.services.markAsTouched();
    this.form.controls.services.markAsDirty();
  }

  isServiceSelected(service: string): boolean {
    return this.form.controls.services.value.includes(service);
  }

  fieldInvalid(name: keyof typeof this.form.controls): boolean {
    const field = this.form.controls[name];
    return field.invalid && field.touched;
  }

  submitProject(): void {
    if (this.isSubmitting || this.submitted) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const firstInvalidStep = this.stepFields.findIndex((fields) => fields.some((field) => this.form.get(field)?.invalid));
      this.currentStep = firstInvalidStep < 0 ? this.stepTitles.length - 1 : firstInvalidStep;
      this.stepError = 'Please complete the highlighted required details before submitting.';
      return;
    }
    this.stepError = '';

    const value = this.form.getRawValue();
    const enquiry: LeadEnquiry = { ...value, submissionId: this.submissionId };
    this.submitError = '';
    this.isSubmitting = true;
    this.enquiries.submit(enquiry).pipe(finalize(() => { this.isSubmitting = false; this.changeDetector.markForCheck(); })).subscribe({
      next: (result) => { this.emailNotificationSent = result.emailSent; this.submitted = true; },
      error: (error) => {
        if (error.status === 429) {
          this.submitError = 'Too many attempts. Please wait before trying again.';
        } else if ([404, 502, 503, 504].includes(error.status)) {
          this.submitError = 'Project submissions are temporarily unavailable. Your details are still here. Please try again later or contact us on WhatsApp.';
        } else {
          this.submitError = 'We could not confirm your submission. Your details are still here. Please try again or contact us on WhatsApp.';
        }
      },
    });
  }
}
