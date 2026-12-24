import { Routes } from '@angular/router';
import { HomePageComponent } from './features/home/home-page.component';
import { SignInScreenComponent } from './features/auth/sign-in-screen.component';

export const routes: Routes = [
  { path: '', component: HomePageComponent, title: 'Branchet — Every role, in your own words' },
  { path: 'login', component: SignInScreenComponent, title: 'Sign in — Branchet' },
  { path: '**', redirectTo: '' },
];
