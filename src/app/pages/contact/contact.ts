import { Component } from '@angular/core';
import { WhatsAppService } from '../../shared/services/whatsapp.service';

@Component({
  imports: [],
  selector: 'app-contact',
  templateUrl: './contact.html',
})
export class Contact {
  readonly emailUrl =
    'mailto:Jitenderverma8239@gmail.com?subject=' +
    encodeURIComponent('Project enquiry') +
    '&body=' +
    encodeURIComponent(
      'Hello JUVO Team,\n\nI would like to discuss a project with you. Please share the next steps and availability.\n\nProject details:\n\nMy name:\nMy company (if applicable):\nRequired services:\nEstimated budget:\nPreferred timeline:\n\nThank you.'
    );

  constructor(readonly whatsapp: WhatsAppService) {}
}
