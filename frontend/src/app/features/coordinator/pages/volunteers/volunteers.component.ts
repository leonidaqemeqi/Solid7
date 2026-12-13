import { locale } from '../../../../core/i18n';
import { tCoordinator } from '../../coordinator.i18n';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { UserAvatarComponent } from '../../../../shared/ui/user-avatar/user-avatar.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';
import { Toast } from 'primeng/toast';
import { AppIconComponent } from '../../../../shared/ui/app-icon/app-icon.component';
import type { PickupPoint } from '../../../donations/data-access/coordinator-donations.model';
import { CoordinatorDonationsService } from '../../../donations/data-access/coordinator-donations.service';
import { today } from '../../../donations/data-access/coordinator-donations.logic';
import { type ShiftFilter, byDay, filterShifts, initials, planningSummary, weekdays } from '../../data-access/volunteers.logic';
import type { PlannedShift, RosterVolunteer } from '../../data-access/volunteers.model';
import { VolunteersService } from '../../data-access/volunteers.service';
import { ShiftFormComponent } from './shift-form/shift-form.component';
import { ShiftRowComponent } from './shift-row/shift-row.component';

const DAY = 86_400_000;
const shiftDay = (base: string, days: number) => new Date(Date.parse(base + 'T12:00:00Z') + days * DAY).toISOString().slice(0, 10);

/** Coordinator page: plan shifts at each point, assign volunteers, validate attendance, see the team. */
@Component({
  imports: [PageHeaderComponent, UserAvatarComponent, FormsModule, ButtonDirective, Dialog, Message, Select, SelectButton, Skeleton, Toast, AppIconComponent,
    ShiftFormComponent, ShiftRowComponent],
  templateUrl: './volunteers.component.html',
  styleUrl: './volunteers.component.scss',
  providers: [MessageService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VolunteersComponent {
  protected readonly tx = tCoordinator;
  private readonly api = inject(VolunteersService);
  private readonly donations = inject(CoordinatorDonationsService);
  private readonly toast = inject(MessageService);
  private readonly form = viewChild(ShiftFormComponent);

  protected readonly today = today();
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'denied'>('loading');
  protected readonly points = signal<PickupPoint[]>([]);
  protected readonly roster = signal<RosterVolunteer[]>([]);
  protected readonly shifts = signal<PlannedShift[]>([]);
  protected readonly filter = signal<ShiftFilter>('open');
  protected readonly point = signal<number | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly planning = signal(false);

  protected readonly filters: { label: string; value: ShiftFilter }[] = [
    { get label() { return tCoordinator('pt.open'); }, value: 'open' },
    { get label() { return tCoordinator('db.toApprove'); }, value: 'todo' },
    { get label() { return tCoordinator('vo.all'); }, value: 'all' },
  ];
  protected readonly pointOptions = computed(() => this.points().map((p) => ({ label: p.nome, value: p.id_punto })));
  protected readonly summary = computed(() => planningSummary(this.shifts(), this.roster(), this.today));
  protected readonly days = computed(() => byDay(filterShifts(this.shifts(), this.filter(), this.point(), this.today)));
  protected readonly initials = initials;
  protected readonly weekdays = weekdays;

  constructor() {
    this.load();
  }

  protected load(quiet = false) {
    if (!quiet) this.state.set('loading');
    forkJoin({
      points: this.donations.points(),
      roster: this.api.roster(),
      shifts: this.api.shifts(shiftDay(this.today, -14), shiftDay(this.today, 28)),
    }).subscribe({
      next: (r) => {
        this.points.set(r.points);
        this.roster.set(r.roster);
        this.shifts.set(r.shifts);
        this.state.set('ready');
      },
      error: (e: { status?: number }) => {
        if (!quiet) this.state.set(e.status === 403 ? 'denied' : 'error');
      },
    });
  }

  protected openForm() {
    this.planning.set(true);
    queueMicrotask(() => this.form()?.reset(shiftDay(this.today, 1), this.point()));
  }

  protected created(s: PlannedShift) {
    this.planning.set(false);
    this.notify(tCoordinator('vo.planned'), `${s.mansione} · ${this.date(s.data_turno)} · ${s.fascia_oraria}`);
    if (s.stato === 'SCOPERTO') this.filter.set('open');
    this.load(true);
  }

  protected assign(s: PlannedShift, volunteerId: number) {
    this.run(s, this.api.assign(s.id_turno, volunteerId), (r) => `${r.volontario} · ${r.mansione}`, tCoordinator('vo.assigned'));
  }

  protected complete(s: PlannedShift) {
    this.run(s, this.api.complete(s.id_turno), (r) => `${r.volontario} · ` + tCoordinator('vo.hoursValidated', { h: r.ore_verificate + ' h' }), tCoordinator('vo.attended'));
  }

  protected cancel(s: PlannedShift) {
    this.run(s, this.api.cancel(s.id_turno), (r) => `${r.mansione} · ${this.date(r.data_turno)}`, tCoordinator('vo.shiftCancelled'));
  }

  private run(s: PlannedShift, call: Observable<PlannedShift>, detail: (r: PlannedShift) => string, summary: string) {
    this.busyId.set(s.id_turno);
    call.subscribe({
      next: (r) => {
        this.busyId.set(null);
        this.notify(summary, detail(r));
        this.load(true);
      },
      error: (e: { error?: { detail?: unknown } }) => {
        this.busyId.set(null);
        const d = e.error?.detail;
        this.toast.add({ severity: 'error', summary: tCoordinator('vo.refused'), detail: typeof d === 'string' ? d : tCoordinator('vo.tryAgain') });
        this.load(true);
      },
    });
  }

  private notify(summary: string, detail: string) {
    this.toast.add({ severity: 'success', summary, detail });
  }

  protected date(d: string) {
    const label = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00'));
    return d === this.today ? tCoordinator('vo.todayPrefix', { label }) : label;
  }

  protected hours(v: number) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' h';
  }
}
