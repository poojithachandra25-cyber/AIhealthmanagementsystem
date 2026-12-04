import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DeptDropdown } from './dept-dropdown';

describe('Departments dropdown', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeptDropdown],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  async function setup() {
    const fixture = TestBed.createComponent(DeptDropdown);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const trigger = host.querySelector<HTMLButtonElement>('.trigger')!;
    const isOpen = async () => {
      await fixture.whenStable();
      return !!host.querySelector('.panel');
    };
    return { host, trigger, isOpen };
  }

  it('a tap (focus/hover followed by click) opens it and keeps it open', async () => {
    const { host, trigger, isOpen } = await setup();
    host.dispatchEvent(new Event('mouseenter'));
    host.dispatchEvent(new FocusEvent('focusin'));
    trigger.click();
    expect(await isOpen()).toBe(true);
  });

  it('a click on its own toggles it open and a later click closes it', async () => {
    const { trigger, isOpen } = await setup();
    trigger.click();
    expect(await isOpen()).toBe(true);
    await new Promise((r) => setTimeout(r, 550));
    trigger.click();
    expect(await isOpen()).toBe(false);
  });

  it('Escape closes it', async () => {
    const { trigger, isOpen } = await setup();
    trigger.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(await isOpen()).toBe(false);
  });
});
