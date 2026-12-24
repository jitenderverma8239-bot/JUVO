import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WhatsAppService } from '../../shared/services/whatsapp.service';

@Component({
  imports: [RouterLink],
  selector: 'app-contact',
  templateUrl: './contact.html',
})
export class Contact {
  constructor(readonly whatsapp: WhatsAppService) {}
}
