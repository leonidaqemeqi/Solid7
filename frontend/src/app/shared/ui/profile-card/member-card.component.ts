import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Skeleton } from 'primeng/skeleton';
import { memberFacts } from '../../data-access/members.logic';
import { MembersService } from '../../data-access/members.service';
import { ProfileCardComponent } from './profile-card.component';

/** Another member's public card, loaded by account number (used in pop-ups on faces). */
@Component({
  selector: 'app-member-card',
  imports: [ProfileCardComponent, Skeleton],
  template: `
    @if (member.error()) {
      <p class="note">Ce profil n’est pas disponible.</p>
    } @else if (member.value(); as m) {
      <app-profile-card [compact]="true" [name]="m.nome" [role]="m.role" [photo]="m.foto" [cover]="m.cover"
        [description]="m.description" [facts]="facts()" />
    } @else {
      <div class="loading"><p-skeleton height="6rem" /><p-skeleton shape="circle" size="4.4rem" /><p-skeleton width="60%" /><p-skeleton width="80%" /></div>
    }
  `,
  styles: `:host{display:block;width:min(20rem,86vw)} .loading{display:grid;gap:.5rem} .note{margin:.5rem;color:var(--text-muted)}`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberCardComponent {
  private readonly members = inject(MembersService);
  readonly memberId = input.required<number>();
  protected readonly member = rxResource({ params: () => this.memberId(), stream: ({ params }) => this.members.get(params) });
  protected readonly facts = computed(() => (this.member.hasValue() ? memberFacts(this.member.value()) : []));
}
