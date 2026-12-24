import { Component } from '@angular/core';
import { WhatsAppService } from '../../services/whatsapp.service';

@Component({
  imports: [],
  selector: 'app-whatsapp-float',
  templateUrl: './whatsapp-float.html',
})
export class WhatsAppFloat {
  constructor(readonly whatsapp: WhatsAppService) {}
}
