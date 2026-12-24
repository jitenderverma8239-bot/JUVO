import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { StartProject } from './start-project';
import { LeadEnquiryService } from '../../shared/services/lead-enquiry.service';

describe('StartProject', () => {
  function createPage(submit = vi.fn().mockReturnValue(of({ id: 'lead-1', status: 'new', submittedAt: '2026-11-14T12:00:00.000Z' }))) {
    TestBed.configureTestingModule({
      imports: [StartProject],
      providers: [provideRouter([]), { provide: LeadEnquiryService, useValue: { submit } }],
    });
    const fixture = TestBed.createComponent(StartProject);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, submit };
  }

  function fillRequiredFields(page: StartProject): void {
    page.form.patchValue({
      fullName: 'Asha Sharma',
      companyName: 'Asha Studio',
      email: 'asha@example.com',
      whatsappNumber: '+91 98765 43210',
      projectType: 'Business Website',
      estimatedBudget: '₹25,000 – ₹50,000',
      projectTimeline: 'Within 1 Month',
      projectDescription: 'A considered website for my design studio.',
      problemToSolve: 'Customers need a clearer way to understand our services.',
      consentToContact: true,
    });
    page.toggleService('Website Development', true);
  }

  it('keeps the visitor on a step and marks required fields when they are missing', () => {
    const { page } = createPage();
    page.nextStep();
    expect(page.currentStep).toBe(0);
    expect(page.fieldInvalid('fullName')).toBe(true);
    expect(page.fieldInvalid('email')).toBe(true);
  });

  it('validates every step and submits only when all required details are valid', () => {
    const { page, submit } = createPage();
    fillRequiredFields(page);

    page.nextStep();
    expect(page.currentStep).toBe(1);
    page.form.controls.services.setValue([]);
    page.nextStep();
    expect(page.currentStep).toBe(1);
    page.toggleService('Website Development', true);
    page.nextStep();
    expect(page.currentStep).toBe(2);
    page.nextStep();
    expect(page.currentStep).toBe(3);

    page.form.controls.referenceUrl.setValue('not a URL');
    page.submitProject();
    expect(page.submitted).toBe(false);
    expect(submit).not.toHaveBeenCalled();

    page.form.controls.referenceUrl.setValue('https://example.com');
    page.submitProject();
    expect(submit).toHaveBeenCalledOnce();
    expect(page.submitted).toBe(true);
    expect(page.isSubmitting).toBe(false);
  });

  it('does not claim success when the API fails', () => {
    const submit = vi.fn().mockReturnValue(throwError(() => new Error('API unavailable')));
    const { page } = createPage(submit);
    fillRequiredFields(page);
    page.submitProject();
    expect(page.submitted).toBe(false);
    expect(page.submitError).toContain('could not save your enquiry');
    expect(page.isSubmitting).toBe(false);
  });

  it('does not send the same enquiry twice after the API confirms it', () => {
    const { page, submit } = createPage();
    fillRequiredFields(page);
    page.submitProject();
    page.submitProject();
    expect(submit).toHaveBeenCalledOnce();
  });
});
