import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './core/auth/auth.service';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{
        provide: AuthService,
        useValue: {
          status: signal('loading'),
          user: signal(null),
          error: signal(''),
          signInUrl: 'http://localhost:8080/oauth2/authorization/google',
          initialize: async () => undefined,
          signOut: async () => undefined,
        },
      }],
    }).compileComponents();
  });

  it('shows a loading state while the session is checked', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Opening your workspace');
  });
});
