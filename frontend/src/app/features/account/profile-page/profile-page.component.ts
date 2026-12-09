import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AccountService, roleLabels } from '../../../core/services/account.service';
import { UserAvatarComponent } from '../../../shared/ui/user-avatar/user-avatar.component';
import { ProfileService, ProfileFields, Profile } from '../data-access/profile.service';

@Component({
  imports:[ReactiveFormsModule,UserAvatarComponent], templateUrl:'./profile-page.component.html',
  styleUrl:'./profile-page.component.scss', changeDetection:ChangeDetectionStrategy.OnPush,
})
export class ProfilePageComponent {
  private readonly api=inject(ProfileService);
  private readonly accounts=inject(AccountService);
  private readonly fb=inject(FormBuilder).nonNullable;
  protected readonly user=this.accounts.user;
  protected readonly roleLabels=roleLabels;
  protected readonly profile=signal<Profile|null>(null);
  protected readonly busy=signal(false);
  protected readonly error=signal('');
  protected readonly saved=signal(false);
  protected readonly days=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  protected readonly fields=[
    ['first_name','Prénom','given-name'],['last_name','Nom de famille','family-name'],
    ['city','Ville','address-level2'],['country','Pays','country-name'],['phone','Téléphone','tel']
  ] as const;
  protected readonly form=this.fb.group({
    display_name:['',Validators.required],first_name:'',last_name:'',description:'',biography:'',
    phone:'',city:'',country:'',avatar:this.fb.control<ProfileFields['avatar']>(null),reminder_emails:false,
    donor_kind:this.fb.control<ProfileFields['donor_kind']>(null),company_name:'',
    weekdays:this.fb.control<number[]>([])
  });
  constructor(){ this.load(); }
  protected load(){
    this.busy.set(true); this.error.set('');
    this.api.get().subscribe({next:p=>this.apply(p),error:()=>this.fail('Chargement impossible.')});
  }
  protected save(){
    if(this.busy() || this.form.invalid) return;
    this.busy.set(true); this.error.set(''); this.saved.set(false);
    const fields=this.form.getRawValue();
    if(fields.donor_kind!=='corporate') fields.company_name='';
    this.api.save(fields).subscribe({next:p=>{
      this.apply(p); this.saved.set(true);
      this.accounts.current().subscribe({error:()=>this.error.set('Profil enregistré. Actualisez la page pour mettre à jour l’en-tête.')});
    },error:()=>this.fail('Échec de l’enregistrement. Vérifiez les champs et réessayez.')});
  }
  private apply(p:Profile){ this.profile.set(p); this.form.patchValue(p); this.form.markAsPristine(); this.busy.set(false); }
  private fail(message:string){ this.error.set(message); this.busy.set(false); }
}
