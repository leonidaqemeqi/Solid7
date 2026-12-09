import {Component,input,output,computed} from '@angular/core';
import {art} from '../../data-access/offer-form';
@Component({selector:'b-category-selector',imports:[],templateUrl:'./category-selector.component.html',styleUrl:'./category-selector.component.scss'})
export class CategorySelectorComponent {readonly categories=input.required<string[]>();readonly selected=input.required<string>();readonly choose=output<string>();protected art=art;}
