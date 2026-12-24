import { AfterViewInit, Component, effect, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OpeningSequenceService } from '../../shared/services/opening-sequence.service';

@Component({
  imports: [RouterLink],
  selector: 'app-hero',
  templateUrl: './hero.html',
  styleUrl: './hero.css',
})
export class Hero implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('strip') private strip?: ElementRef<HTMLElement>;
  @ViewChild('stripTrack') private stripTrack?: ElementRef<HTMLElement>;
  readonly galleryStarted = signal(false);
  private galleryFrame = 0;
  private galleryResize?: ResizeObserver;
  private galleryCards: { element: HTMLElement; center: number; lastTransform: string }[] = [];
  private galleryWidth = 0;
  readonly headingText = 'From Idea to Launch.';
  readonly typedCount = signal(0);
  readonly typing = signal(false);
  readonly cycling = signal(false);
  readonly currentWord = signal('Launch.');
  private readonly words = ['Launch.', 'Website.', 'App.'];
  private wordIndex = 0;
  private wordLength = 7;
  private deleting = false;
  private typingStarted = false;
  private typingTimer = 0;
  private readonly motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private readonly motionChanged = () => {
    if (this.motion?.matches) this.stopTyping();
    else if (this.opening.ready() && !this.typing()) this.beginTyping();
  };
  constructor(private readonly opening: OpeningSequenceService) {
    effect(() => {
      if (opening.revealing() || opening.ready()) this.galleryStarted.set(true);
      if ((opening.revealing() || opening.ready()) && !this.typingStarted && !this.motion?.matches) {
        this.beginTyping();
      }
    });
  }

  private measureGallery = (): void => {
    const strip = this.strip?.nativeElement;
    const track = this.stripTrack?.nativeElement;
    if (!strip || !track) return;
    this.galleryWidth = strip.clientWidth;
    this.galleryCards = Array.from(track.querySelectorAll<HTMLElement>('.reference-strip-group')).flatMap(group =>
      Array.from(group.querySelectorAll<HTMLElement>('.strip-card')).map(element => ({
        element,
        center: group.offsetLeft + element.offsetLeft + element.offsetWidth / 2,
        lastTransform: '',
      }))
    );
  };

  private drawGalleryArc = (): void => {
    const strip = this.strip?.nativeElement;
    const track = this.stripTrack?.nativeElement;
    if (!strip || !track || this.motion?.matches) return;
    if (this.galleryStarted() && this.galleryWidth) {
      const left = track.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      const depth = Math.min(32, this.galleryWidth * .026);
      for (const card of this.galleryCards) {
        const x = Math.max(-1.25, Math.min(1.25, (left + card.center - this.galleryWidth / 2) / (this.galleryWidth / 2)));
        const transform = `translateY(${(depth * x * x).toFixed(2)}px) rotate(${(x * 3).toFixed(2)}deg)`;
        if (transform !== card.lastTransform) {
          card.element.style.transform = transform;
          card.lastTransform = transform;
        }
      }
    }
    this.galleryFrame = window.requestAnimationFrame(this.drawGalleryArc);
  };

  ngAfterViewInit(): void {
    this.measureGallery();
    if (this.strip && 'ResizeObserver' in window) {
      this.galleryResize = new ResizeObserver(this.measureGallery);
      this.galleryResize.observe(this.strip.nativeElement);
    }
    if (!this.motion?.matches) this.galleryFrame = window.requestAnimationFrame(this.drawGalleryArc);
  }

  private beginTyping(): void {
    this.typingStarted = true;
    this.typing.set(true);
    this.cycling.set(true);
    this.wordIndex = 0;
    this.wordLength = this.words[0].length;
    this.deleting = false;
    this.currentWord.set(this.words[0]);
    this.typingTimer = window.setTimeout(() => {
      this.deleting = true;
      this.advanceWord();
    }, 3200);
  }

  private scheduleCharacter(): void {
    const count = this.typedCount();
    const previous = this.headingText[count - 1];
    const delay = count === 0 ? 160 : count === 10 ? 130 : previous === ' ' ? 85 : 55 + (count % 3) * 12;
    this.typingTimer = window.setTimeout(() => {
      const next = count + 1;
      this.typedCount.set(next);
      if (next >= this.headingText.length) {
        this.cycling.set(true);
        this.typingTimer = window.setTimeout(() => {
          this.deleting = true;
          this.advanceWord();
        }, 2000);
      }
      else this.scheduleCharacter();
    }, delay);
  }

  private advanceWord(): void {
    if (this.deleting) {
      this.wordLength--;
      this.currentWord.set(this.words[this.wordIndex].slice(0, this.wordLength));
      if (this.wordLength === 0) {
        this.deleting = false;
        this.wordIndex = (this.wordIndex + 1) % this.words.length;
        this.typingTimer = window.setTimeout(() => this.advanceWord(), 180);
      } else {
        this.typingTimer = window.setTimeout(() => this.advanceWord(), 45);
      }
    } else {
      this.wordLength++;
      this.currentWord.set(this.words[this.wordIndex].slice(0, this.wordLength));
      if (this.wordLength === this.words[this.wordIndex].length) {
        this.typingTimer = window.setTimeout(() => {
          this.deleting = true;
          this.advanceWord();
        }, 2000);
      } else {
        this.typingTimer = window.setTimeout(() => this.advanceWord(), 75);
      }
    }
  }

  private stopTyping(): void {
    window.clearTimeout(this.typingTimer);
    this.typing.set(false);
  }

  ngOnInit(): void {
    this.motion?.addEventListener('change', this.motionChanged);
  }

  ngOnDestroy(): void {
    window.cancelAnimationFrame(this.galleryFrame);
    this.galleryResize?.disconnect();
    this.stopTyping();
    this.motion?.removeEventListener('change', this.motionChanged);
  }
}
