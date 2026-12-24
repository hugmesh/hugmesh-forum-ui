import { Component, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ForumCategory, ForumService } from './forum.service';

/**
 * Category manager (ADMIN). Without a category nobody can post, and until now the forum had no
 * screen to create one. Lists every category the board has and creates new ones (name,
 * description, optional parent). The BFF answers `created` when the board applied the change and
 * `pending-reconcile` (nothing exists yet) when the board is unreachable; the second is shown
 * as a failure, never as success.
 *
 * Gated on {@link ForumService.isAdmin} (UI convenience; the BFF is the real gate: ROLE_ADMIN).
 * a11y: h1, labelled fields, role="status"/"alert" outcome line, a real submit button; the
 * outcome is inline text, not a dialog.
 */
@Component({
  selector: 'hug-forum-categories-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './forum-categories-admin.component.html',
  styleUrl: './forum-categories-admin.component.scss',
})
export class ForumCategoriesAdminComponent {
  private readonly forum = inject(ForumService);

  readonly isAdmin = this.forum.isAdmin;
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly categories = signal<ForumCategory[]>([]);
  readonly error = signal('');
  readonly outcome = signal<{ kind: 'status' | 'alert'; text: string } | null>(null);

  readonly name = signal('');
  readonly description = signal('');
  readonly parentId = signal<string>('');

  private requested = false;

  constructor() {
    effect(() => {
      if (this.isAdmin() && !this.requested) {
        this.requested = true;
        untracked(() => void this.load());
      }
    });
  }

  /** Load (or reload) the category list. */
  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.categories.set(await this.forum.listAdminCategories());
    } catch {
      this.error.set('Could not load the categories. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Create a category from the form. */
  async create(): Promise<void> {
    const name = this.name().trim();
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.outcome.set(null);
    try {
      const parent = this.parentId() ? Number(this.parentId()) : undefined;
      const state = await this.forum.createCategory(name, this.description().trim(), parent);
      if (state === 'created') {
        this.outcome.set({ kind: 'status', text: `Category "${name}" created.` });
        this.name.set('');
        this.description.set('');
        this.parentId.set('');
        await this.load();
      } else {
        this.outcome.set({
          kind: 'alert',
          text: `Category "${name}" was NOT created: the forum board (phpBB) did not answer. Nothing changed. If this mesh never had the board, retrying will not help: turn on the phpBB forum service for the mesh, then try again.`,
        });
      }
    } catch {
      this.outcome.set({ kind: 'alert', text: 'Could not create the category. Check the name and try again.' });
    } finally {
      this.busy.set(false);
    }
  }
}
