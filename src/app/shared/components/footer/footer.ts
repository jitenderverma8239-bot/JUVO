import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WhatsAppService } from '../../services/whatsapp.service';

@Component({
  imports: [RouterLink],
  selector: 'app-footer',
  templateUrl: './footer.html',
})
export class Footer {
  readonly emailUrl =
    'mailto:Jitenderverma8239@gmail.com?subject=' +
    encodeURIComponent('Project enquiry') +
    '&body=' +
    encodeURIComponent(
      'Hello JUVO Team,\n\nI would like to discuss a project with you. Please share the next steps and availability.\n\nProject details:\n\nMy name:\nMy company (if applicable):\nRequired services:\nEstimated budget:\nPreferred timeline:\n\nThank you.'
    );

  constructor(readonly whatsapp: WhatsAppService) {}
}
