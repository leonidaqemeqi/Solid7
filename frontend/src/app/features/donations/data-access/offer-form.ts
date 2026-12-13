import { tDonations } from '../donations.i18n';
import {FormControl,FormGroup,Validators} from '@angular/forms';
import {HttpClient} from '@angular/common/http';
import {inject,Injectable} from '@angular/core';
export interface Catalog {categories:string[];storage:string[];units:string[]}
export const art:Record<string,[string,string]>={
 get 'Prodotti da Forno'():[string,string]{return [tDonations('art.bread'),'images/dashboard/bread.png']},get 'Latticini e Formaggi'():[string,string]{return [tDonations('art.milk'),'images/dashboard/milk.png']},get 'Frutta e Verdura'():[string,string]{return [tDonations('cat.fruit'),'images/dashboard/crate.png']},get 'Scatolame e Legumi'():[string,string]{return [tDonations('art.tins'),'images/pantry.webp']},get 'Pasta e Cereali'():[string,string]{return [tDonations('cat.pasta'),'images/pantry-card.webp']},get 'Beni Prima Necessità (Igiene)'():[string,string]{return [tDonations('cat.hygiene'),'icons/openmoji/soap.svg']},get 'Prodotti Infanzia'():[string,string]{return [tDonations('art.baby'),'icons/openmoji/glass-of-milk.svg']}};
export { storageLabels } from './donation-labels';
export function formatDate(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const amount=()=>new FormControl<number|null>(null,[Validators.required,Validators.min(.001),Validators.max(1e9)]);
export function itemGroup(category:string,description=''){return new FormGroup({
 category:new FormControl(category,{nonNullable:true,validators:Validators.required}),
 description:new FormControl(description,{nonNullable:true,validators:[Validators.required,Validators.pattern(/\S/),Validators.maxLength(250)]}),
 quantity:amount(),unit:new FormControl('kg',{nonNullable:true,validators:Validators.required}),weight:new FormControl<number|null>(null),
 storage:new FormControl('',{nonNullable:true,validators:Validators.required}),expiry:new FormControl<Date|null>(null,Validators.required)
},{validators:g=>{const {unit,quantity,weight}=g.value;return unit==='pcs'&&quantity!=null&&!Number.isInteger(quantity)?{pieces:true}:unit!=='kg'&&(!(weight>0)||weight>1e9)?{weight:true}:null}})}
export type ItemGroup=ReturnType<typeof itemGroup>;
export type Draft=ReturnType<ItemGroup['getRawValue']>;
export interface BatchItem{categoria:string;descrizione_prodotto:string;quantity:number;unit:string;quantita_kg:number;deperibilita:string;data_scadenza:string}
@Injectable({providedIn:'root'})
export class OfferFormService{
 private http=inject(HttpClient);catalog(){return this.http.get<Catalog>('/api/v1/donazioni/catalog')}
 submit(body:{request_id:string;items:BatchItem[];notes:string}){return this.http.post<{batch_id:number;donation_ids:number[]}>('/api/v1/donazioni/batch',body)}
}
