import {Component,computed,inject,signal} from '@angular/core';
import {FormArray,FormControl,FormGroup,ReactiveFormsModule,Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ConfirmationService,MessageService} from 'primeng/api';
import {ButtonModule} from 'primeng/button';import {ToastModule} from 'primeng/toast';import {ConfirmDialogModule} from 'primeng/confirmdialog';import {TextareaModule} from 'primeng/textarea';
import {CategorySelectorComponent} from './category-selector/category-selector.component';
import {DonationItemFormComponent} from './donation-item-form/donation-item-form.component';
import {DonationSummaryComponent} from './donation-summary/donation-summary.component';
import {HttpErrorResponse} from '@angular/common/http';
import {serverErrors} from '../data-access/server-errors.logic';
import {OfferFormService,ItemGroup,Draft,Catalog,itemGroup,formatDate} from '../data-access/offer-form';
@Component({imports:[ReactiveFormsModule,ButtonModule,ToastModule,ConfirmDialogModule,TextareaModule,CategorySelectorComponent,DonationItemFormComponent,DonationSummaryComponent],providers:[ConfirmationService,MessageService],templateUrl:'./donation-page.component.html',styleUrl:'./donation-page.component.scss'})
export class DonationPageComponent{
 private api=inject(OfferFormService);private confirm=inject(ConfirmationService);private toast=inject(MessageService);private route=inject(ActivatedRoute);
 protected catalog=signal<Catalog|null>(null);protected active=signal(0);protected drafts=signal<Draft[]>([]);protected selected=computed(()=>this.drafts()[this.active()]?.category||'');
 protected busy=signal(false);protected error=signal('');protected success=signal('');
 protected items=new FormArray<ItemGroup>([]);protected form=new FormGroup({items:this.items,notes:new FormControl('',{nonNullable:true,validators:Validators.maxLength(500)})});
 private lastBody='';private key='';
 constructor(){this.items.valueChanges.pipe(takeUntilDestroyed()).subscribe(()=>this.drafts.set(this.items.getRawValue()));this.load()}
 protected load(){this.error.set('');this.api.catalog().subscribe({next:c=>{this.catalog.set(c);if(!this.items.length)this.items.push(itemGroup(c.categories[0],this.route.snapshot.queryParamMap.get('collection')||''))},error:()=>this.error.set('Impossible de charger le catalogue. Vérifiez votre accès et réessayez.')})}
 protected choose(code:string){this.items.at(this.active()).controls.category.setValue(code);this.success.set('')}
 protected add(){if(this.items.length>=30)return;this.items.push(itemGroup(this.selected()));this.active.set(this.items.length-1);this.success.set('')}
 protected remove(i:number){if(this.items.length<=1)return;this.items.removeAt(i);this.active.set(Math.min(i,this.items.length-1))}
 protected review(){if(this.busy())return;this.error.set('');this.success.set('');if(this.form.invalid){this.form.markAllAsTouched();this.error.set('Vérifiez les produits avant l’envoi.');return}
 this.confirm.confirm({header:'Confirmer votre don',message:'Envoyer cette offre de '+this.items.length+' produit(s) à notre équipe ?',acceptLabel:'Confirmer',rejectLabel:'Revenir',accept:()=>this.submit()})}
 private submit(){if(this.busy()||this.form.invalid)return;const body={notes:this.form.controls.notes.value.trim(),items:this.items.getRawValue().map(i=>({categoria:i.category,descrizione_prodotto:i.description.trim(),quantity:i.quantity!,unit:i.unit,quantita_kg:i.unit==='kg'?i.quantity!:i.weight!,deperibilita:i.storage,data_scadenza:formatDate(i.expiry!)}))};const serialized=JSON.stringify(body);
 if(serialized!==this.lastBody){this.key=crypto.randomUUID();this.lastBody=serialized}
 this.busy.set(true);this.api.submit({...body,request_id:this.key}).subscribe({next:r=>{this.busy.set(false);this.success.set('Offre nº '+r.batch_id+' enregistrée · '+r.donation_ids.length+' produit(s).');this.toast.add({severity:'success',summary:'Offre enregistrée',detail:this.success()});this.items.clear();this.items.push(itemGroup(this.catalog()!.categories[0]));this.active.set(0);this.form.controls.notes.reset();this.form.markAsPristine();this.form.markAsUntouched();this.lastBody=''},error:(e:HttpErrorResponse)=>{this.busy.set(false);if(e.status===422){this.showServerErrors(e.error?.detail);return}this.error.set('Envoi non confirmé. Vos produits sont conservés. Réessayez.');this.toast.add({severity:'error',summary:'Envoi non confirmé',detail:'Vos données sont conservées.'})}})}
  /** Puts each 422 message on its field (cleared as soon as the field changes) and opens the first wrong product. */
 private showServerErrors(detail:unknown){const r=serverErrors(detail);
  r.items.forEach((fields,i)=>{const g=this.items.at(i);if(!g)return;for(const [name,msg] of Object.entries(fields)){const c=g.get(name);c?.setErrors({...(c.errors??{}),server:msg});c?.markAsTouched()}});
  if(r.notes){this.form.controls.notes.setErrors({server:r.notes});this.form.controls.notes.markAsTouched()}
  const first=[...r.items.keys()].sort((a,b)=>a-b)[0];if(first!==undefined)this.active.set(first);
  const count=[...r.items.values()].reduce((n,f)=>n+Object.keys(f).length,0)+(r.notes?1:0);
  this.error.set([count?'Le serveur a refusé '+count+' champ(s) : corrigez les zones signalées en rouge.':'',...r.general].filter(Boolean).join(' '));
  this.toast.add({severity:'warn',summary:'Offre à corriger',detail:'Vos produits sont conservés.'})}
}
