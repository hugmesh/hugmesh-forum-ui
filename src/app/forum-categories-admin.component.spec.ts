import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { ForumCategoriesAdminComponent } from './forum-categories-admin.component';
import { ForumCategory, ForumService } from './forum.service';

function cat(id: number, name: string): ForumCategory {
  return { id, name, description: `${name} desc`, topicCount: id };
}

describe('ForumCategoriesAdminComponent', () => {
  let fixture: ComponentFixture<ForumCategoriesAdminComponent>;
  let forum: jasmine.SpyObj<ForumService>;
  const isAdmin = signal(true);

  beforeEach(async () => {
    forum = jasmine.createSpyObj<ForumService>('ForumService', ['listAdminCategories', 'createCategory']);
    (forum as unknown as { isAdmin: typeof isAdmin }).isAdmin = isAdmin;
    isAdmin.set(true);
    forum.listAdminCategories.and.resolveTo([cat(2, 'General')]);
    forum.createCategory.and.resolveTo('created');
    await TestBed.configureTestingModule({
      imports: [ForumCategoriesAdminComponent],
      providers: [provideRouter([]), { provide: ForumService, useValue: forum }],
    }).compileComponents();
    fixture = TestBed.createComponent(ForumCategoriesAdminComponent);
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const q = (id: string) => el().querySelector<HTMLElement>(`[data-testid="${id}"]`);
  async function render() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function fill(name: string, description = '') {
    fixture.componentInstance.name.set(name);
    fixture.componentInstance.description.set(description);
    await fixture.componentInstance.create();
    await render();
  }

  it('lists the existing categories for an admin', async () => {
    await render();
    expect(forum.listAdminCategories).toHaveBeenCalledTimes(1);
    expect(el().querySelectorAll('[data-testid="cat-row"]').length).toBe(1);
    expect(q('cat-list')!.textContent).toContain('General');
    expect(el().querySelectorAll('h1').length).toBe(1);
  });

  it('is hidden from a non-admin and makes no request', async () => {
    isAdmin.set(false);
    await render();
    expect(q('cat-admin-gated')).not.toBeNull();
    expect(forum.listAdminCategories).not.toHaveBeenCalled();
    expect(q('cat-create')).toBeNull();
  });

  it('says so when there are no categories', async () => {
    forum.listAdminCategories.and.resolveTo([]);
    await render();
    expect(q('cat-list-empty')!.textContent).toContain('Create the first one');
  });

  it('creates a category, confirms it, clears the form and reloads the list', async () => {
    await render();
    forum.listAdminCategories.and.resolveTo([cat(2, 'General'), cat(3, 'Help')]);
    await fill('Help', 'Ask here');
    expect(forum.createCategory).toHaveBeenCalledWith('Help', 'Ask here', undefined);
    expect(q('cat-outcome')!.getAttribute('role')).toBe('status');
    expect(q('cat-outcome')!.textContent).toContain('Help');
    expect(fixture.componentInstance.name()).toBe('');
    expect(el().querySelectorAll('[data-testid="cat-row"]').length).toBe(2);
  });

  it('passes the chosen parent through', async () => {
    await render();
    fixture.componentInstance.parentId.set('2');
    await fill('Sub');
    expect(forum.createCategory).toHaveBeenCalledWith('Sub', '', 2);
  });

  it('reports a board that is not reachable as NOT created, and keeps the form', async () => {
    await render();
    forum.createCategory.and.resolveTo('pending');
    await fill('Lost');
    const o = q('cat-outcome')!;
    expect(o.getAttribute('role')).toBe('alert');
    expect(o.textContent).toContain('NOT created');
    expect(o.textContent).toContain('phpBB forum service');
    expect(fixture.componentInstance.name()).toBe('Lost');
  });

  it('shows an error when the request fails', async () => {
    await render();
    forum.createCategory.and.rejectWith(new Error('400'));
    await fill('Bad');
    expect(q('cat-outcome')!.getAttribute('role')).toBe('alert');
  });

  it('ignores a blank name', async () => {
    await render();
    await fill('   ');
    expect(forum.createCategory).not.toHaveBeenCalled();
  });

  it('shows a load failure instead of an empty list', async () => {
    forum.listAdminCategories.and.rejectWith(new Error('500'));
    await render();
    expect(q('cat-list-error')).not.toBeNull();
    expect(q('cat-list-empty')).toBeNull();
  });
});
