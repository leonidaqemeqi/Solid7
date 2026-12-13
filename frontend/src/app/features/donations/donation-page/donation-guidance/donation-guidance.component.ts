import { tDonations } from '../../donations.i18n';
import {Component,input,output,computed} from '@angular/core';

@Component({selector:'b-donation-guidance',imports:[],templateUrl:'./donation-guidance.component.html',styleUrl:'./donation-guidance.component.scss'})
export class DonationGuidanceComponent {protected readonly tx = tDonations;}
