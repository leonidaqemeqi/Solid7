import { locale } from '../../../core/i18n';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

const format = new Intl.NumberFormat(locale());

@Component({
  selector: 'b-count-up',
  templateUrl: './animated-counter.component.html',
  styleUrl: './animated-counter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnimatedCounterComponent {
  readonly value = input.required<number>();
  readonly prefix = input('');
  readonly suffix = input('');
  readonly animate = input(false);
  private readonly current = signal<number | null>(null);
  protected readonly finalLabel = computed(() => this.label(this.value()));
  protected readonly visibleLabel = computed(() => this.label(this.current() ?? this.value()));

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroy = inject(DestroyRef);
    let frame = 0;
    afterNextRender(() => {
      if (
        !this.animate() ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !('IntersectionObserver' in window)
      )
        return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          observer.disconnect();
          const finalValue = this.value();
          const start = performance.now();
          const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / 720);
            this.current.set(Math.round(finalValue * (1 - (1 - progress) ** 3)));
            if (progress < 1) frame = requestAnimationFrame(tick);
            else this.current.set(null);
          };
          frame = requestAnimationFrame(tick);
        },
        { threshold: 0.6 },
      );
      this.current.set(0);
      observer.observe(host);
      destroy.onDestroy(() => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      });
    });
  }

  private label(value: number): string {
    return this.prefix() + format.format(value).replaceAll('\u202f', '\u00a0') + this.suffix();
  }
}
