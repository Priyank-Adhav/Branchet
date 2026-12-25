import { bootstrapApplication } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { inject as injectAnalytics, pageview } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { filter } from 'rxjs';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).then((application) => {
  injectAnalytics({ disableAutoTrack: true });
  const speedInsights = injectSpeedInsights({ softNavs: false });
  const router = application.injector.get(Router);

  const recordPageView = (url: string): void => {
    const path = url.split(/[?#]/, 1)[0] || '/';
    pageview({ route: path, path });
    speedInsights?.setRoute(path);
  };

  recordPageView(router.url);
  router.events
    .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
    .subscribe((event) => recordPageView(event.urlAfterRedirects));
}).catch((err) => console.error(err));
