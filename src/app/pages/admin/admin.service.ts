import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { tap } from 'rxjs';

export interface Enquiry {
  id: string; full_name: string; company_name: string | null; email: string; phone: string;
  project_type: string; services: string[]; budget: string; timeline: string;
  description: string; problem: string; reference_url: string | null; source_page: string;
  status: string; created_at: string; updated_at: string;
  notes?: { id: string; text: string; created_at: string }[];
  history?: { old_status: string | null; new_status: string; created_at: string }[];
  notifications?: { kind: string; status: string; attempts: number; last_error: string | null }[];
}
export interface Filters { q: string; status: string; date_from: string; date_to: string; }

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private token = '';
  get signedIn() { return !!this.token; }
  private get headers() { return new HttpHeaders({ Authorization: 'Bearer ' + this.token }); }
  private params(filters: Filters) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) if (value) params = params.set(key, value);
    return params;
  }
  login(email: string, password: string) {
    return this.http.post<{ access_token: string }>('/api/admin/login', { email, password })
      .pipe(tap(result => { this.token = result.access_token; }));
  }
  logout() {
    const request = this.http.post<void>('/api/admin/logout', {}, { headers: this.headers });
    return request.pipe(tap({ next: () => { this.token = ''; }, error: () => { this.token = ''; } }));
  }
  clear() { this.token = ''; }
  list(filters: Filters, offset: number) {
    return this.http.get<{ items: Enquiry[]; total: number }>('/api/admin/enquiries', {
      headers: this.headers, params: this.params(filters).set('limit', 25).set('offset', offset)
    });
  }
  stats() { return this.http.get<{ total: number; new: number; completed: number }>('/api/admin/dashboard/stats', { headers: this.headers }); }
  detail(id: string) { return this.http.get<Enquiry>('/api/admin/enquiries/' + id, { headers: this.headers }); }
  update(id: string, data: { status?: string; note?: string }) {
    return this.http.patch<Enquiry>('/api/admin/enquiries/' + id, data, { headers: this.headers });
  }
  remove(id: string) {
    return this.http.delete<void>('/api/admin/enquiries/' + id, { headers: this.headers, params: { confirm: 'true' } });
  }
  export(filters: Filters) {
    return this.http.get('/api/admin/enquiries/export', { headers: this.headers, params: this.params(filters), responseType: 'blob' });
  }
}
