import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Hero } from '../hero/hero';
import { Work } from '../work/work';
import { About } from '../about/about';
import { Process } from '../process/process';
import { Contact } from '../contact/contact';

@Component({
  imports: [Hero, Work, About, Process, Contact, RouterLink],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  readonly afterwordWords = 'Launching is just the beginning. We stay with you after launch, helping keep your product fast, reliable and ready to grow.'.split(' ');
}
