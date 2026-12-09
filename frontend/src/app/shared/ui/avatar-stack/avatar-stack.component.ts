import { ChangeDetectionStrategy, Component, computed, input, signal, viewChild } from '@angular/core';
import { Avatar } from 'primeng/avatar';
import { AvatarGroup } from 'primeng/avatargroup';
import { Popover } from 'primeng/popover';
import { MemberCardComponent } from '../profile-card/member-card.component';
import { initialsOf } from '../user-avatar/initials';
import { type Person, stackOf } from './avatar-stack.logic';

/** Faces of the people who work on something together (PrimeNG AvatarGroup), « +N » past `max`; a click shows the person's card. */
@Component({
  selector: 'app-avatar-stack',
  imports: [Avatar, AvatarGroup, Popover, MemberCardComponent],
  template: `
    @let s = stack();
    @if (people().length) {
      <p-avatar-group [attr.aria-label]="(label() ? label() + ' : ' : '') + s.sentence" role="group">
        @for (p of s.shown; track p.id ?? p.nome) {
          @if (p.id) {
            <button type="button" class="face" (click)="open($event, p.id)" [attr.aria-label]="'Voir le profil de ' + p.nome"
              [attr.title]="p.ruolo ? p.nome + ' · ' + p.ruolo : p.nome">
              <p-avatar [image]="p.foto || undefined" [label]="p.foto ? undefined : initials(p.nome)" shape="circle" [size]="avatarSize()" />
            </button>
          } @else {
            <p-avatar [image]="p.foto || undefined" [label]="p.foto ? undefined : initials(p.nome)" shape="circle" [size]="avatarSize()"
              [attr.title]="p.nome" />
          }
        }
        @if (s.more) {
          <p-avatar [label]="'+' + s.more" shape="circle" [size]="avatarSize()" styleClass="more" class="more" [attr.title]="s.sentence" />
        }
      </p-avatar-group>
      <p-popover #card appendTo="body">
        @if (openId(); as id) { <app-member-card [memberId]="id" /> }
      </p-popover>
    } @else if (empty()) {
      <span class="none">{{ empty() }}</span>
    }
  `,
  styles: `
    :host{display:inline-flex;vertical-align:middle}
    .face{all:unset;cursor:pointer;border-radius:50%;margin-left:-.6rem;display:inline-flex;transition:transform .15s}
    .face:first-child{margin-left:0}
    .face:hover{transform:translateY(-2px);position:relative;z-index:1}
    .face:focus-visible{outline:2px solid var(--green);outline-offset:2px}
    :host ::ng-deep .p-avatar-group .p-avatar{border:2px solid var(--white,#fff);background:var(--pale);color:var(--green);font-weight:800}
    :host ::ng-deep .p-avatar-group .face .p-avatar{margin-left:0}
    :host ::ng-deep .p-avatar img{object-fit:cover}
    :host(.xs) ::ng-deep .p-avatar{width:1.75rem;height:1.75rem;font-size:.64rem}
    :host(.xs) .face{margin-left:-.5rem}
    :host ::ng-deep .more .p-avatar,:host ::ng-deep .p-avatar.more{background:var(--primary-tint);font-size:.72rem}
    .none{color:var(--text-muted);font-size:.82rem}
  `,
  host: { '[class.xs]': "size() === 'xs'" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarStackComponent {
  readonly people = input.required<readonly Person[]>();
  readonly max = input(4);
  readonly size = input<'xs' | 'sm' | 'md'>('sm');
  /** What the group is, for screen readers: « Équipe du point ». */
  readonly label = input('');
  /** Text when nobody is there yet; nothing is shown when empty. */
  readonly empty = input('');
  protected readonly stack = computed(() => stackOf(this.people(), this.max()));
  protected readonly avatarSize = computed(() => (this.size() === 'md' ? 'large' : 'normal'));
  protected readonly initials = initialsOf;
  protected readonly openId = signal<number | null>(null);
  private readonly card = viewChild<Popover>('card');

  protected open(event: Event, id: number) {
    const same = this.openId() === id;
    this.openId.set(id);
    if (same) this.card()?.toggle(event);
    else { this.card()?.hide(); setTimeout(() => this.card()?.show(event, event.currentTarget as HTMLElement)); }
  }
}
