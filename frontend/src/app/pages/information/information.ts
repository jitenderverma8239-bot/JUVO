import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WhatsAppService } from '../../shared/services/whatsapp.service';

export interface InformationPage {
  title: string;
  description: string;
  eyebrow: string;
  intro: string;
  sections: { heading: string; text: string }[];
}

export const informationPages: Record<string, InformationPage> = {
  about: {
    title: 'About JUVOS | The Digital Product Studio',
    description: 'Meet JUVOS, an independent digital product studio in India.',
    eyebrow: 'The studio',
    intro: 'JUVOS is an independent digital product studio in India. We design and develop websites, online stores and digital experiences around the needs of businesses and their customers.',
    sections: [
      { heading: 'Our approach', text: 'We start with the goals and scope of a project, then bring design and development together with a focus on responsive, usable experiences.' },
      { heading: 'Our services', text: 'We design and develop websites, online stores and digital products.' }
    ]
  },
  contact: {
    title: 'Contact JUVOS | Digital Product Studio',
    description: 'Contact JUVOS in India about website design, development and digital product projects.',
    eyebrow: 'Get in touch',
    intro: 'Tell JUVOS about your website or digital product project.',
    sections: [{ heading: 'Project enquiries', text: 'Use the project enquiry form to share your goals, budget and timeline.' }]
  },
  'company-information': {
    title: 'Company Information | JUVOS',
    description: 'Official brand information for JUVOS, an independent digital product studio in India.',
    eyebrow: 'Brand information',
    intro: 'JUVOS is the brand name of an independent digital product studio.',
    sections: [
      { heading: 'Business details', text: 'Country: India. Business type: Digital Product Studio.' },
      { heading: 'Legal identity', text: 'This page identifies the JUVOS brand. No incorporation or registration status is represented here.' },
      { heading: 'Official website', text: 'https://juvos.store/' }
    ]
  },
  'privacy-policy': {
    title: 'Privacy Policy | JUVOS',
    description: 'Learn how JUVOS handles information submitted through its project enquiry form.',
    eyebrow: 'Site policies',
    intro: 'This policy describes the information collected through JUVOS’s project enquiry form.',
    sections: [
      { heading: 'Information collected', text: 'The form collects your name, business name, email, WhatsApp number and project details, including budget, timeline and an optional reference URL.' },
      { heading: 'Use and storage', text: 'Enquiries are stored so JUVOS can review and respond to your request. When email notifications are configured, enquiry details are sent through the email delivery provider.' },
      { heading: 'Questions or requests', text: 'For questions about your enquiry data or to request deletion, contact JUVOS through the project enquiry form.' }
    ]
  },
  'terms-and-conditions': {
    title: 'Terms and Conditions | JUVOS',
    description: 'Read the website and project enquiry terms for JUVOS.',
    eyebrow: 'Site policies',
    intro: 'These terms cover use of the JUVOS website and its project enquiry process.',
    sections: [
      { heading: 'Project enquiries', text: 'Submitting an enquiry does not create a project agreement. Scope, pricing, deliverables and timelines should be agreed separately before work begins.' },
      { heading: 'Website content', text: 'Website content describes the studio and its services. Contact JUVOS if you wish to reuse material or have a question about this site.' }
    ]
  },
  reviews: {
    title: 'Client Reviews | JUVOS',
    description: 'Learn how to share genuine client feedback with JUVOS.',
    eyebrow: 'Client feedback',
    intro: 'Client feedback will be published here with the reviewer’s permission when it is available.',
    sections: [{ heading: 'Share your experience', text: 'If you have worked with JUVOS, share your feedback, project context and preferred display name through the contact options. Please say whether you give permission for public display.' }]
  },
  'case-studies': {
    title: 'Project Case Studies | JUVOS',
    description: 'Explore JUVOS’s studio work and learn about its digital design and development focus.',
    eyebrow: 'Studio work',
    intro: 'Explore the studio’s selected work. Detailed client case studies will be added when project information and publication permission are available.',
    sections: [{ heading: 'Areas of work', text: 'JUVOS’s studio portfolio covers web design, finance interfaces and digital learning experiences.' }]
  }
};

@Component({
  selector: 'app-information',
  imports: [RouterLink],
  templateUrl: './information.html',
  styleUrl: './information.css'
})
export class Information {
  readonly whatsapp = inject(WhatsAppService);
  private readonly route = inject(ActivatedRoute);
  get page(): InformationPage {
    return informationPages[this.route.snapshot.data['page'] as string];
  }
  get isContact(): boolean { return this.route.snapshot.data['page'] === 'contact'; }
  get isReviews(): boolean { return this.route.snapshot.data['page'] === 'reviews'; }
  get isStudies(): boolean { return this.route.snapshot.data['page'] === 'case-studies'; }
}


