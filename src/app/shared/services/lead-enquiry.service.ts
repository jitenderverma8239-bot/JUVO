import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, timeout } from 'rxjs';

export interface LeadEnquiry {
  submissionId: string;
  fullName: string;
  companyName: string;
  email: string;
  whatsappNumber: string;
  projectType: string;
  services: string[];
  estimatedBudget: string;
  projectTimeline: string;
  projectDescription: string;
  problemToSolve: string;
  referenceUrl: string;
  consentToContact: boolean;
}

export interface LeadSubmissionResponse {
  id: string;
  status: 'new';
  submittedAt: string;
  duplicate?: boolean;
  emailSent: boolean;
}

@Injectable({ providedIn: 'root' })
export class LeadEnquiryService {
  private readonly http = inject(HttpClient);

  submit(enquiry: LeadEnquiry): Observable<LeadSubmissionResponse> {
    return this.http.post<LeadSubmissionResponse>('/api/enquiries', { ...enquiry, sourcePage: '/start-a-project' }).pipe(timeout(20000));
  }
}
