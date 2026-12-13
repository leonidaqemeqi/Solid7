import { tAccount } from '../account.i18n';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AccountService, roleLabels } from '../../../core/services/account.service';
import { ProfileCardComponent } from '../../../shared/ui/profile-card/profile-card.component';
import { AppIconComponent } from '../../../shared/ui/app-icon/app-icon.component';
import { type CardFact, monthYear } from '../../../shared/data-access/members.logic';
import { ProfileService, ProfileFields, Profile } from '../data-access/profile.service';
import { coverImage, photoProblem, squarePhoto } from '../data-access/profile-photo.logic';

@Component({
  imports:[ReactiveFormsModule,ProfileCardComponent,AppIconComponent], templateUrl:'./profile-page.component.html',
  styleUrl:'./profile-page.component.scss', changeDetection:ChangeDetectionStrategy.OnPush,
})
export class ProfilePageComponent {
  protected readonly tx = tAccount;
  private readonly api=inject(ProfileService);
  private readonly accounts=inject(AccountService);
  private readonly fb=inject(FormBuilder).nonNullable;
  protected readonly user=this.accounts.user;
  protected readonly roleLabels=roleLabels;
  protected readonly profile=signal<Profile|null>(null);
  protected readonly busy=signal(false);
  protected readonly error=signal('');
  protected readonly saved=signal(false);
  protected readonly photoBusy=signal(false);
  protected readonly photoMessage=signal('');
  protected readonly hasPhoto=computed(()=>!!this.user()?.avatarUrl?.startsWith('/api/v1/photos/'));
  protected readonly hasCover=computed(()=>!!this.user()?.coverUrl);
  protected readonly canEdit=computed(()=>!!this.user()?.permissions?.includes('profile.edit'));
  protected readonly facts=computed<CardFact[]>(()=>{
    const p=this.profile(); if(!p) return [];
    const out:CardFact[]=[];
    if(p.company_name) out.push({icon:'store',text:p.company_name});
    if(p.pickup_points.length) out.push({icon:'pin',text:p.pickup_points.join(' · ')});
    else if(p.city) out.push({icon:'pin',text:[p.city,p.country].filter(Boolean).join(', ')});
    if(p.joined_at) out.push({icon:'calendar',text:tAccount('pf.since', { date: monthYear(p.joined_at) })});
    return out;
  });
  protected get days(){ return tAccount('pf.days').split(','); }
  protected get fields(){ return [
    ['first_name',tAccount('pf.first'),'given-name'],['last_name',tAccount('pf.last'),'family-name'],
    ['city',tAccount('pf.city'),'address-level2'],['country',tAccount('pf.country'),'country-name'],['phone',tAccount('pf.phone'),'tel']
  ] as const; }
  protected readonly form=this.fb.group({
    display_name:['',Validators.required],first_name:'',last_name:'',description:'',biography:'',
    phone:'',city:'',country:'',avatar:this.fb.control<ProfileFields['avatar']>(null),reminder_emails:false,
    donor_kind:this.fb.control<ProfileFields['donor_kind']>(null),company_name:'',
    weekdays:this.fb.control<number[]>([])
  });
  constructor(){ this.load(); }
  protected load(){
    this.busy.set(true); this.error.set('');
    this.api.get().subscribe({next:p=>this.apply(p),error:()=>this.fail(tAccount('pf.loadFail'))});
  }
  protected save(){
    if(this.busy() || this.form.invalid) return;
    this.busy.set(true); this.error.set(''); this.saved.set(false);
    const fields=this.form.getRawValue();
    if(fields.donor_kind!=='corporate') fields.company_name='';
    this.api.save(fields).subscribe({next:p=>{
      this.apply(p); this.saved.set(true);
      this.accounts.current().subscribe({error:()=>this.error.set(tAccount('pf.savedReload'))});
    },error:()=>this.fail(tAccount('pf.saveFail'))});
  }
  /** Crops and resizes the chosen picture in the browser (square photo or 3:1 cover), then sends it. */
  protected async chooseImage(input:HTMLInputElement, kind:'photo'|'cover'){
    const file=input.files?.[0]; input.value='';
    if(!file || this.photoBusy()) return;
    const problem=photoProblem(file);
    if(problem){ this.photoMessage.set(problem); return; }
    this.photoBusy.set(true); this.photoMessage.set('');
    let image:Blob;
    try{ image=await (kind==='photo'?squarePhoto(file):coverImage(file)); }
    catch{ this.photoBusy.set(false); this.photoMessage.set(tAccount('pf.unreadable')); return; }
    (kind==='photo'?this.api.uploadPhoto(image):this.api.uploadCover(image)).subscribe({
      next:({url})=>{ this.patchAccount(kind,url); this.photoMessage.set(kind==='photo'?tAccount('pf.photoSaved'):tAccount('pf.coverSaved')); },
      error:(e)=>{ this.photoBusy.set(false); this.photoMessage.set(typeof e?.error?.detail==='string'?e.error.detail:tAccount('pf.sendFail')); },
    });
  }
  protected removeImage(kind:'photo'|'cover'){
    if(this.photoBusy()) return;
    this.photoBusy.set(true);
    (kind==='photo'?this.api.removePhoto():this.api.removeCover()).subscribe({
      next:()=>this.accounts.current().subscribe({
        next:()=>{ this.photoBusy.set(false); this.photoMessage.set(kind==='photo'?tAccount('pf.photoRemoved'):tAccount('pf.coverRemoved')); },
        error:()=>{ this.patchAccount(kind,null); this.photoMessage.set(tAccount('pf.imageRemoved')); }}),
      error:()=>{ this.photoBusy.set(false); this.photoMessage.set(tAccount('pf.deleteFail')); },
    });
  }
  private patchAccount(kind:'photo'|'cover', url:string|null){
    const a=this.user(); if(a) this.accounts.user.set(kind==='photo'?{...a,avatarUrl:url}:{...a,coverUrl:url});
    this.photoBusy.set(false);
  }
  private apply(p:Profile){ this.profile.set(p); this.form.patchValue(p); this.form.markAsPristine(); this.busy.set(false); }
  private fail(message:string){ this.error.set(message); this.busy.set(false); }
}
