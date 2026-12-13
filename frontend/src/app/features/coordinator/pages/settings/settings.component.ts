import { tCoordinator } from '../../coordinator.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { Toast } from 'primeng/toast';
import { accountPaths } from '../../../../core/config/site-paths';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { IconName } from '../../../../shared/ui/app-icon/icon-registry';
import type { CoordinatorSettings } from '../../data-access/settings.model';
import { SettingsService } from '../../data-access/settings.service';
import { PointSettingsComponent } from './point-settings/point-settings.component';
import { SecuritySettingsComponent } from './security-settings/security-settings.component';
import { ThresholdSettingsComponent } from './threshold-settings/threshold-settings.component';

type Section = 'points' | 'thresholds' | 'mine' | 'security';

/** Coordinator settings: the pickup-point network, stock thresholds, my points and account security. */
@Component({
  imports: [PageHeaderComponent, FormsModule, RouterLink, ButtonDirective, Checkbox, Message, Skeleton, Toast, AppIconComponent,
    PointSettingsComponent, SecuritySettingsComponent, ThresholdSettingsComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  providers: [MessageService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(SettingsService);
  private readonly toast = inject(MessageService);
  protected readonly profilePath = accountPaths.profile;

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly settings = signal<CoordinatorSettings | null>(null);
  protected readonly section = signal<Section>('points');
  protected readonly mine = signal<number[]>([]);
  protected readonly savingMine = signal(false);

  protected readonly sections: { id: Section; label: string; hint: string; icon: IconName }[] = [
    { id: 'points', get label() { return tCoordinator('nav.points'); }, get hint() { return tCoordinator('st.hPoints'); }, icon: 'location' },
    { id: 'thresholds', get label() { return tCoordinator('st.thresholds'); }, get hint() { return tCoordinator('st.hThresholds'); }, icon: 'warehouses' },
    { id: 'mine', get label() { return tCoordinator('st.mine'); }, get hint() { return tCoordinator('st.hMine'); }, icon: 'community' },
    { id: 'security', get label() { return tCoordinator('st.security'); }, get hint() { return tCoordinator('st.hSecurity'); }, icon: 'lock' },
  ];
  protected readonly current = computed(() => this.sections.find((s) => s.id === this.section())!);
  protected readonly mineChanged = computed(() =>
    [...this.mine()].sort().join() !== [...(this.settings()?.miei_punti ?? [])].sort().join());

  constructor() {
    this.load();
  }

  protected load(quiet = false) {
    if (!quiet) this.state.set('loading');
    this.api.settings().subscribe({
      next: (s) => {
        this.settings.set(s);
        this.mine.set([...s.miei_punti]);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => {
        if (!quiet) this.state.set(e.status === 403 ? 'denied' : 'error');
      },
    });
  }

  protected saved(message: string) {
    this.toast.add({ severity: 'success', summary: tCoordinator('st.saved'), detail: message });
    this.load(true);
  }

  protected saveMine() {
    this.savingMine.set(true);
    this.api.saveMyPoints(this.mine()).subscribe({
      next: () => {
        this.savingMine.set(false);
        this.saved(this.mine().length ? tCoordinator('st.youAreContact') : tCoordinator('st.noLongerContact'));
      },
      error: () => {
        this.savingMine.set(false);
        this.toast.add({ severity: 'error', summary: tCoordinator('st.notSavedShort'), detail: tCoordinator('st.tryAgain') });
      },
    });
  }
}
