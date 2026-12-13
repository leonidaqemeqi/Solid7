import { tDonations } from '../../donations.i18n';
import {Component,input,output,computed} from '@angular/core';
import {ReactiveFormsModule} from '@angular/forms';import {InputTextModule} from 'primeng/inputtext';import {InputNumberModule} from 'primeng/inputnumber';import {SelectModule} from 'primeng/select';import {DatePickerModule} from 'primeng/datepicker';import {ButtonModule} from 'primeng/button';import {art,storageLabels,Catalog,ItemGroup} from '../../data-access/offer-form';
@Component({selector:'b-donation-item',imports:[ReactiveFormsModule,InputTextModule,InputNumberModule,SelectModule,DatePickerModule,ButtonModule],templateUrl:'./donation-item-form.component.html',styleUrl:'./donation-item-form.component.scss'})
export class DonationItemFormComponent {protected readonly tx = tDonations;readonly group=input.required<ItemGroup>();readonly catalog=input.required<Catalog>();readonly index=input.required<number>();readonly removable=input(false);readonly remove=output<void>();readonly activate=output<void>();protected art=art;/** Message sent back by the server for one field (task 04b). */
 protected server(name:string):string|null{return this.group().get(name)?.errors?.['server']??null}
 protected hasServer(){return ['description','quantity','unit','weight','storage','expiry'].some(n=>this.server(n))}
 protected options=computed(()=>this.catalog().storage.map(value=>({value,label:storageLabels[value]})));}
