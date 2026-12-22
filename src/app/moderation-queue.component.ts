import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { ForumService, ModerationQueueDepth, QueueDecision, QueuedPost } from './forum.service';
import { MFA_CHALLENGE_ROUTE, StepUpRequiredError } from './step-up';

/**
 * The forum moderation queue (forum-ui#23): how many posts are waiting for review,
 * the queued posts themselves, and approve/reject per post or for a selection.
 *
 * Reads: GET /bff/forum/moderation/queue (the count and its source) and
 * GET /bff/forum/moderation/queue/items (the posts). Writes: POST
 * /bff/forum/moderation/queue/{id}/approve|reject. All are gated on the BFF by
 * ADMIN, or MOD and FORUM, the same predicate as {@link ForumService.canModerate}.
 *
 * Gated in the component on {@link ForumService.canModerate} (not a route guard,
 * because the session hydrates asynchronously): a caller who is not a forum
 * moderator sees a plain message and no request is made. The queue is loaded as
 * soon as the role is known.
 *
 * States: loading, count + list, empty, unavailable (the BFF's phpBB seam is
 * degraded; shown as "unavailable", never as zero or as an empty list), step-up
 * required (offers the platform's MFA challenge), and a plain error. Reject asks
 * for a confirmation first; approve does not. Decisions run one post at a time, so
 * a failure part-way reports how many went through.
 *
 * a11y: one h1; loading/count/unavailable/outcome are role="status", errors are
 * role="alert"; every checkbox has a label; the confirm prompt is a labelled group;
 * every control is a real button or input.
 */
@Component({
  selector: 'hug-forum-moderation-queue',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './moderation-queue.component.html',
  styleUrl: './moderation-queue.component.scss',
})
export class ModerationQueueComponent {
  private readonly forum = inject(ForumService);
  private readonly router = inject(Router);

  readonly canModerate = this.forum.canModerate;

  readonly loading = signal(false);
  readonly queue = signal<ModerationQueueDepth | null>(null);
  readonly items = signal<readonly QueuedPost[]>([]);
  readonly error = signal('');
  readonly listError = signal('');
  readonly stepUp = signal(false);
  readonly mfaChallengeRoute = MFA_CHALLENGE_ROUTE;

  /** Ids of the posts ticked for a bulk decision. */
  readonly selected = signal<ReadonlySet<string>>(new Set());
  /** Ids waiting for the reject confirmation, or null when no prompt is open. */
  readonly confirmingReject = signal<readonly string[] | null>(null);
  /** True while a decision is being sent. */
  readonly busy = signal(false);
  /** The last decision's outcome, announced politely. */
  readonly outcome = signal('');
  readonly outcomeIsError = signal(false);

  readonly selectedCount = computed(() => this.selected().size);
  readonly allSelected = computed(() => {
    const items = this.items();
    const sel = this.selected();
    return items.length > 0 && items.every((p) => sel.has(p.id));
  });

  /** Loads once, the first time the caller is known to be a moderator. */
  private requested = false;

  constructor() {
    effect(() => {
      if (this.canModerate() && !this.requested) {
        this.requested = true;
        untracked(() => void this.load());
      }
    });
  }

  /** Fetch the queue count, then the queued posts (also the "Check again" action). */
  async load(): Promise<void> {
    if (!this.canModerate()) return;
    this.loading.set(true);
    this.error.set('');
    this.listError.set('');
    this.stepUp.set(false);
    this.outcome.set('');
    this.confirmingReject.set(null);
    try {
      const depth = await this.forum.getModerationQueueDepth();
      this.queue.set(depth);
      this.items.set([]);
      this.selected.set(new Set());
      if (depth.available && (depth.depth ?? 0) > 0) {
        try {
          this.items.set(await this.forum.listModerationQueue());
        } catch (e) {
          if (e instanceof StepUpRequiredError) {
            this.stepUp.set(true);
          } else {
            this.listError.set('Could not load the queued posts. Please try again.');
          }
        }
      }
    } catch (e) {
      this.queue.set(null);
      this.items.set([]);
      if (e instanceof StepUpRequiredError) {
        this.stepUp.set(true);
      } else {
        this.error.set('Could not load the moderation queue. Please try again.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  isSelected(id: string): boolean {
    return this.selected().has(id);
  }

  toggle(id: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(id);
    else next.delete(id);
    this.selected.set(next);
  }

  toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.items().map((p) => p.id)) : new Set());
  }

  /** Approve one post (from its row) or the selection (no id). */
  approve(id?: string): Promise<void> {
    return this.run(id ? [id] : [...this.selected()], 'approve');
  }

  /** Ask to confirm rejecting one post (from its row) or the selection (no id). */
  askReject(id?: string): void {
    const ids = id ? [id] : [...this.selected()];
    if (ids.length === 0) return;
    this.outcome.set('');
    this.confirmingReject.set(ids);
  }

  confirmReject(): Promise<void> {
    const ids = this.confirmingReject() ?? [];
    this.confirmingReject.set(null);
    return this.run(ids, 'reject');
  }

  cancelReject(): void {
    this.confirmingReject.set(null);
  }

  /** Send the decision for each id, one at a time, and report what went through. */
  private async run(ids: readonly string[], decision: QueueDecision): Promise<void> {
    if (ids.length === 0 || this.busy()) return;
    this.busy.set(true);
    this.outcome.set('');
    this.outcomeIsError.set(false);
    let done = 0;
    let failed = 0;
    try {
      for (const id of ids) {
        try {
          await this.forum.decideQueuedPost(id, decision);
          done++;
          this.removeItem(id);
        } catch (e) {
          if (e instanceof StepUpRequiredError) {
            this.stepUp.set(true);
            failed += ids.length - done - failed;
            break;
          }
          failed++;
        }
      }
    } finally {
      this.busy.set(false);
    }
    const verb = decision === 'approve' ? 'Approved' : 'Rejected';
    const noun = (n: number) => (n === 1 ? 'post' : 'posts');
    let msg = done > 0 ? `${verb} ${done} ${noun(done)}.` : '';
    if (failed > 0) {
      const what = decision === 'approve' ? 'approved' : 'rejected';
      msg = `${msg} ${failed} ${noun(failed)} could not be ${what}. Please try again.`.trim();
      this.outcomeIsError.set(true);
    }
    this.outcome.set(msg);
  }

  private removeItem(id: string): void {
    this.items.set(this.items().filter((p) => p.id !== id));
    if (this.selected().has(id)) this.toggle(id, false);
    const q = this.queue();
    if (q && q.available && q.depth !== null) {
      this.queue.set({ ...q, depth: Math.max(0, q.depth - 1) });
    }
  }

  /** The host-level URL the MFA challenge returns to: this very page. */
  mfaReturnTo(): string {
    return this.router.url;
  }
}
