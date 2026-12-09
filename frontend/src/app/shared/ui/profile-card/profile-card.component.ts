import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Avatar } from 'primeng/avatar';
import { Tag } from 'primeng/tag';
import { type Role, roleLabels } from '../../../core/services/account.service';
import { type CardFact, ROLE_BANNERS } from '../../data-access/members.logic';
import { AppIconComponent } from '../app-icon/app-icon.component';
import { initialsOf } from '../user-avatar/initials';

/**
 * A person's card: cover banner, round photo over its edge, name, tags, short presentation, facts and actions.
 * Put buttons in `<div actions>` and banner controls (e.g. « Changer la couverture ») in `<div cover-actions>`.
 */
@Component({
  selector: 'app-profile-card',
  imports: [Avatar, Tag, AppIconComponent],
  templateUrl: './profile-card.component.html',
  styleUrl: './profile-card.component.scss',
  host: { '[class.compact]': 'compact()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileCardComponent {
  readonly name = input.required<string>();
  readonly role = input.required<Role>();
  readonly photo = input<string | null | undefined>(null);
  readonly cover = input<string | null | undefined>(null);
  readonly tags = input<readonly string[]>([]);
  readonly description = input<string | null | undefined>('');
  readonly facts = input<readonly CardFact[]>([]);
  /** Smaller version for pop-ups and drawers. */
  readonly compact = input(false);

  private readonly brokenPhoto = signal<string | null>(null);
  protected readonly roleLabel = computed(() => roleLabels[this.role()]);
  protected readonly banner = computed(() => this.cover() || ROLE_BANNERS[this.role()]);
  protected readonly image = computed(() => {
    const url = this.photo();
    return url && url !== this.brokenPhoto() ? url : undefined;
  });
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected photoFailed() {
    this.brokenPhoto.set(this.photo() ?? null);
  }
}
