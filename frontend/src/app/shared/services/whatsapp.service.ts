import { Injectable } from '@angular/core';
import { JUVO_WHATSAPP_PHONE } from '../config/whatsapp.config';

@Injectable({ providedIn: 'root' })
export class WhatsAppService {
  private readonly phone = JUVO_WHATSAPP_PHONE.replace(/\D/g, '');

  chatUrl(message: string): string {
    const destination = this.phone ? `https://wa.me/${this.phone}` : 'https://wa.me/';
    return `${destination}?text=${encodeURIComponent(message)}`;
  }
}
