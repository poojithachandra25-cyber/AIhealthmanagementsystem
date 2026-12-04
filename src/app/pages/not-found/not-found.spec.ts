import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../../app.routes';
import { NotFound } from './not-found';

describe('Page not found', () => {
  it('unknown addresses show the 404 page instead of Home', async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes)],
    }).compileComponents();
    const match = routes.find((r) => r.path === '**');
    expect(match?.loadComponent).toBeDefined();
    expect(await match!.loadComponent!()).toBe(NotFound);
    expect(TestBed.inject(Router).config.at(-1)?.path).toBe('**');
  });

  it('offers links back to the site', async () => {
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(NotFound);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Page not found');
    const links = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/', '/departments', '/contact']);
  });
});
