import { Component } from '@angular/core';
import { Hero } from '../hero/hero';
import { Services } from '../services/services';
import { Work } from '../work/work';
import { About } from '../about/about';
import { Process } from '../process/process';
import { Contact } from '../contact/contact';
import { RouterLink } from '@angular/router';

@Component({
  imports: [Hero, Services, Work, About, Process, Contact, RouterLink],
  selector: 'app-home',
  templateUrl: './home.html',
})
export class Home {}
