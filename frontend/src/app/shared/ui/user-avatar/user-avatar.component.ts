import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { initialsOf } from './initials';

@Component({
  selector: 'app-user-avatar',
  templateUrl: './user-avatar.component.html',
  styleUrl: './user-avatar.component.scss',
  host: { '[attr.data-size]': 'size()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserAvatarComponent {
  readonly name = input.required<string>();
  readonly imageUrl = input<string | null>();
  readonly size = input<'xs' | 'sm' | 'md' | 'lg'>('md');

  private readonly failedUrl = signal<string | null>(null);
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly src = computed(() => {
    const url = this.imageUrl();
    return url && url !== this.failedUrl() ? url : null;
  });

  protected imageFailed() {
    this.failedUrl.set(this.imageUrl() ?? null);
  }
}
