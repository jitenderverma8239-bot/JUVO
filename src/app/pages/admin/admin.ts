import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AdminService, Enquiry, Filters } from './admin.service';

@Component({
  selector: 'app-admin',
  imports: [FormsModule, DatePipe, RouterLink],
  templateUrl: './admin.html',
  styleUrl: './admin.css'
})
export class Admin {
  readonly api = inject(AdminService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly statuses = ['new', 'contacted', 'in_progress', 'completed'];
  email = '';
  password = '';
  filters: Filters = { q: '', status: '', date_from: '', date_to: '' };
  applied: Filters = { ...this.filters };
  items: Enquiry[] = [];
  selected: Enquiry | null = null;
  stats = { total: 0, new: 0, completed: 0 };
  total = 0;
  offset = 0;
  note = '';
  status = '';
  message = '';
  busy = false;

  private fail(error: HttpErrorResponse) {
    if (error.status === 401) {
      this.api.clear();
      this.selected = null;
      this.message = 'Please sign in again.';
    } else {
      this.message = typeof error.error?.detail === 'string' ? error.error.detail : 'Request failed. Please try again.';
    }
  }
  login() {
    if (this.busy) return;
    this.busy = true; this.message = '';
    this.api.login(this.email, this.password).pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: () => { this.password = ''; this.busy = false; this.load(); },
      error: e => { this.busy = false; this.message = 'Sign-in failed. Check your credentials or try later.'; }
    });
  }
  logout() {
    this.api.logout().pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: () => { this.selected = null; this.items = []; this.message = 'Signed out.'; },
      error: () => { this.selected = null; this.items = []; this.message = 'Signed out locally. The server session will expire automatically.'; }
    });
  }
  applyFilters() { this.applied = { ...this.filters }; this.offset = 0; this.load(); }
  load() {
    this.message = '';
    this.api.list(this.applied, this.offset).pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: result => { this.items = result.items; this.total = result.total; },
      error: e => this.fail(e)
    });
    this.api.stats().pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({ next: s => { this.stats = s; }, error: e => this.fail(e) });
  }
  open(id: string) {
    this.message = '';
    this.api.detail(id).pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: lead => { this.selected = lead; this.status = lead.status; this.note = ''; },
      error: e => this.fail(e)
    });
  }
  save() {
    if (!this.selected || this.busy) return;
    this.busy = true;
    this.api.update(this.selected.id, { status: this.status, ...(this.note.trim() ? { note: this.note.trim() } : {}) }).pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: lead => { this.busy = false; this.open(lead.id); this.load(); },
      error: e => { this.busy = false; this.fail(e); }
    });
  }
  remove() {
    if (!this.selected || !window.confirm('Permanently delete this enquiry and its notes?')) return;
    this.api.remove(this.selected.id).pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: () => { this.selected = null; this.offset = 0; this.load(); },
      error: e => this.fail(e)
    });
  }
  download() {
    this.api.export(this.applied).pipe(finalize(() => this.changeDetector.markForCheck())).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'juvos-enquiries.csv'; a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: e => this.fail(e)
    });
  }
  page(direction: number) { this.offset = Math.max(0, this.offset + direction * 25); this.load(); }
  label(status: string) { return status.replace('_', ' '); }
}
