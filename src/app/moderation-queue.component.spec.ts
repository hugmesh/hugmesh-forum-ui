import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { ModerationQueueComponent } from './moderation-queue.component';
import { ForumService, ModerationQueueDepth, QueuedPost } from './forum.service';
import { MFA_CHALLENGE_ROUTE, StepUpRequiredError } from './step-up';

function depth(over: Partial<ModerationQueueDepth> = {}): ModerationQueueDepth {
  return { depth: 3, source: 'phpbb', available: true, ...over };
}

function post(id: string, over: Partial<QueuedPost> = {}): QueuedPost {
  return { id, topicId: 7, authorSubject: 'sub-2', excerpt: `post ${id}`, state: 'pending', createdAt: null, ...over };
}

describe('ModerationQueueComponent', () => {
  let fixture: ComponentFixture<ModerationQueueComponent>;
  let component: ModerationQueueComponent;
  let forum: jasmine.SpyObj<ForumService>;
  const canModerate = signal(false);

  beforeEach(async () => {
    forum = jasmine.createSpyObj<ForumService>('ForumService', [
      'getModerationQueueDepth',
      'listModerationQueue',
      'decideQueuedPost',
    ]);
    (forum as unknown as { canModerate: typeof canModerate }).canModerate = canModerate;
    canModerate.set(true);
    forum.getModerationQueueDepth.and.resolveTo(depth());
    forum.listModerationQueue.and.resolveTo([post('1'), post('2'), post('3')]);
    forum.decideQueuedPost.and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [ModerationQueueComponent],
      providers: [provideRouter([]), { provide: ForumService, useValue: forum }],
    }).compileComponents();

    fixture = TestBed.createComponent(ModerationQueueComponent);
    component = fixture.componentInstance;
  });

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }
  function q(testid: string): HTMLElement | null {
    return el().querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  }
  /** Let every pending promise chain finish (the page awaits the count, then the
   *  list, then each decision in turn), then render. A macrotask runs only once the
   *  microtask queue is empty, so two rounds cover every await in the component. */
  async function flush() {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
      fixture.detectChanges();
    }
  }
  async function render() {
    fixture.detectChanges();
    await flush();
  }

  it('shows the queue depth to a forum moderator', async () => {
    await render();
    expect(forum.getModerationQueueDepth).toHaveBeenCalledTimes(1);
    const count = q('mod-queue-count')!;
    expect(count.getAttribute('role')).toBe('status');
    expect(count.textContent).toContain('3 posts are waiting for review');
    expect(el().querySelectorAll('h1').length).toBe(1);
  });

  it('uses the singular for a queue of one', async () => {
    forum.getModerationQueueDepth.and.resolveTo(depth({ depth: 1 }));
    await render();
    expect(q('mod-queue-count')!.textContent).toContain('1 post is waiting for review');
  });

  it('shows a live empty queue as zero', async () => {
    forum.getModerationQueueDepth.and.resolveTo(depth({ depth: 0 }));
    await render();
    expect(q('mod-queue-count')!.textContent).toContain('0 posts are waiting for review');
    expect(q('mod-queue-unavailable')).toBeNull();
  });

  it('says "unavailable", never zero, when the BFF source is degraded', async () => {
    forum.getModerationQueueDepth.and.resolveTo({ depth: null, source: 'degraded', available: false });
    await render();
    expect(q('mod-queue-count')).toBeNull();
    const msg = q('mod-queue-unavailable')!;
    expect(msg.getAttribute('role')).toBe('status');
    expect(msg.textContent).toContain('unavailable');
    expect(msg.textContent).not.toMatch(/\b0\b/);
  });

  it('shows a loading status while the request is in flight', async () => {
    let resolve!: (v: ModerationQueueDepth) => void;
    forum.getModerationQueueDepth.and.returnValue(new Promise((r) => (resolve = r)));
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    expect(q('mod-queue-loading')!.getAttribute('role')).toBe('status');
    expect(q('mod-queue-count')).toBeNull();
    resolve(depth());
    await flush();
    expect(q('mod-queue-loading')).toBeNull();
    expect(q('mod-queue-count')).not.toBeNull();
  });

  it('shows a plain error in a role=alert (and no MFA offer) for an ordinary failure', async () => {
    forum.getModerationQueueDepth.and.rejectWith(new Error('GET failed: 403'));
    await render();
    const err = q('mod-queue-error')!;
    expect(err.getAttribute('role')).toBe('alert');
    expect(q('mod-queue-step-up')).toBeNull();
    expect(q('mod-queue-count')).toBeNull();
  });

  it('offers the MFA challenge with a returnTo back to THIS page on a step-up refusal', async () => {
    forum.getModerationQueueDepth.and.rejectWith(
      new StepUpRequiredError({ retryHeader: 'X-Forum-StepUp', via: 'signal' }, 403, 'requires step-up'),
    );
    spyOnProperty(TestBed.inject(Router), 'url', 'get').and.returnValue('/social/forum/moderation');
    await render();
    expect(q('mod-queue-error')).toBeNull();
    const verify = q('mod-queue-step-up')!.querySelector<HTMLAnchorElement>('[data-testid="mod-queue-step-up-verify"]')!;
    expect(verify.getAttribute('href')).toBe(
      `${MFA_CHALLENGE_ROUTE}?returnTo=${encodeURIComponent('/social/forum/moderation')}`,
    );
  });

  it('"Check again" reloads and clears a previous step-up offer', async () => {
    forum.getModerationQueueDepth.and.rejectWith(
      new StepUpRequiredError({ retryHeader: null, via: 'legacy-phrase' }, 403, 'requires step-up'),
    );
    await render();
    expect(q('mod-queue-step-up')).not.toBeNull();

    forum.getModerationQueueDepth.and.resolveTo(depth({ depth: 2 }));
    q('mod-queue-refresh')!.click();
    await flush();
    expect(forum.getModerationQueueDepth).toHaveBeenCalledTimes(2);
    expect(q('mod-queue-step-up')).toBeNull();
    expect(q('mod-queue-count')!.textContent).toContain('2 posts');
  });

  it('a caller who is not a forum moderator sees the gate message and fires NO request', async () => {
    canModerate.set(false);
    await render();
    expect(q('mod-queue-gated')).not.toBeNull();
    expect(q('mod-queue-refresh')).toBeNull();
    await component.load();
    expect(forum.getModerationQueueDepth).not.toHaveBeenCalled();
  });

  it('loads once the session hydrates and the role arrives after the page opened', async () => {
    canModerate.set(false);
    await render();
    expect(forum.getModerationQueueDepth).not.toHaveBeenCalled();

    canModerate.set(true);
    await render();
    expect(forum.getModerationQueueDepth).toHaveBeenCalledTimes(1);
    expect(q('mod-queue-gated')).toBeNull();
    expect(q('mod-queue-count')).not.toBeNull();
  });

  // ── the queued posts: list, approve, reject, bulk (forum-ui#23) ──────

  async function settle() {
    await flush();
  }

  it('lists the queued posts with a link to each topic', async () => {
    forum.listModerationQueue.and.resolveTo([post('41', { topicId: 9, excerpt: 'hello there' })]);
    forum.getModerationQueueDepth.and.resolveTo(depth({ depth: 1 }));
    await render();
    expect(forum.listModerationQueue).toHaveBeenCalledTimes(1);
    const list = q('mod-queue-list')!;
    expect(list.getAttribute('aria-label')).toBe('Queued posts');
    expect(list.textContent).toContain('hello there');
    expect(q('mod-queue-topic-41')!.getAttribute('href')).toContain('topics/9');
  });

  it('does not ask for the list when the count is zero, and says the queue is empty', async () => {
    forum.getModerationQueueDepth.and.resolveTo(depth({ depth: 0 }));
    await render();
    expect(forum.listModerationQueue).not.toHaveBeenCalled();
    expect(q('mod-queue-empty')!.getAttribute('role')).toBe('status');
  });

  it('does not ask for the list when the count is unavailable', async () => {
    forum.getModerationQueueDepth.and.resolveTo({ depth: null, source: 'degraded', available: false });
    await render();
    expect(forum.listModerationQueue).not.toHaveBeenCalled();
    expect(q('mod-queue-list')).toBeNull();
    expect(q('mod-queue-empty')).toBeNull();
  });

  it('says the posts cannot be listed when the count is above zero but the list is empty', async () => {
    forum.listModerationQueue.and.resolveTo([]);
    await render();
    expect(q('mod-queue-list-unavailable')!.getAttribute('role')).toBe('status');
    expect(q('mod-queue-empty')).toBeNull();
  });

  it('shows a list error in a role=alert and keeps the count', async () => {
    forum.listModerationQueue.and.rejectWith(new Error('GET failed: 500'));
    await render();
    expect(q('mod-queue-list-error')!.getAttribute('role')).toBe('alert');
    expect(q('mod-queue-count')).not.toBeNull();
  });

  it('offers the MFA challenge when the list read needs step-up', async () => {
    forum.listModerationQueue.and.rejectWith(
      new StepUpRequiredError({ retryHeader: 'X-Forum-StepUp', via: 'signal' }, 403, 'requires step-up'),
    );
    await render();
    expect(q('mod-queue-step-up')).not.toBeNull();
  });

  it('approves one post from its row, removes it and lowers the count', async () => {
    await render();
    q('mod-queue-approve-2')!.click();
    await settle();
    expect(forum.decideQueuedPost).toHaveBeenCalledOnceWith('2', 'approve');
    expect(el().querySelector('[data-queued-id="2"]')).toBeNull();
    expect(q('mod-queue-count')!.textContent).toContain('2 posts are waiting');
    const outcome = q('mod-queue-outcome')!;
    expect(outcome.getAttribute('role')).toBe('status');
    expect(outcome.textContent).toContain('Approved 1 post.');
  });

  it('asks before rejecting, and Cancel sends nothing', async () => {
    await render();
    q('mod-queue-reject-1')!.click();
    fixture.detectChanges();
    const prompt = q('mod-queue-reject-confirm')!;
    expect(prompt.getAttribute('role')).toBe('group');
    expect(prompt.textContent).toContain('Reject 1 post?');
    expect(forum.decideQueuedPost).not.toHaveBeenCalled();

    q('mod-queue-reject-cancel')!.click();
    fixture.detectChanges();
    expect(q('mod-queue-reject-confirm')).toBeNull();
    expect(forum.decideQueuedPost).not.toHaveBeenCalled();
  });

  it('rejects one post after the confirmation', async () => {
    await render();
    q('mod-queue-reject-1')!.click();
    fixture.detectChanges();
    q('mod-queue-reject-yes')!.click();
    await settle();
    expect(forum.decideQueuedPost).toHaveBeenCalledOnceWith('1', 'reject');
    expect(el().querySelector('[data-queued-id="1"]')).toBeNull();
    expect(q('mod-queue-outcome')!.textContent).toContain('Rejected 1 post.');
  });

  it('bulk-approves the selected posts and leaves the rest', async () => {
    await render();
    const approveSel = q('mod-queue-approve-selected') as HTMLButtonElement;
    expect(approveSel.disabled).toBeTrue();
    (q('mod-queue-select-1') as HTMLInputElement).click();
    (q('mod-queue-select-3') as HTMLInputElement).click();
    fixture.detectChanges();
    expect(approveSel.disabled).toBeFalse();
    expect(approveSel.textContent).toContain('(2)');
    approveSel.click();
    await settle();
    expect(forum.decideQueuedPost.calls.allArgs()).toEqual([['1', 'approve'], ['3', 'approve']]);
    expect(el().querySelector('[data-queued-id="2"]')).not.toBeNull();
    expect(q('mod-queue-outcome')!.textContent).toContain('Approved 2 posts.');
  });

  it('select all then bulk reject asks once for every post', async () => {
    await render();
    (q('mod-queue-select-all') as HTMLInputElement).click();
    fixture.detectChanges();
    q('mod-queue-reject-selected')!.click();
    fixture.detectChanges();
    expect(q('mod-queue-reject-confirm')!.textContent).toContain('Reject 3 posts?');
    q('mod-queue-reject-yes')!.click();
    await settle();
    expect(forum.decideQueuedPost).toHaveBeenCalledTimes(3);
    expect(q('mod-queue-list')).toBeNull();
    expect(q('mod-queue-empty')).not.toBeNull();
  });

  it('reports a partial failure in a role=alert and keeps the failed post', async () => {
    forum.decideQueuedPost.and.callFake((id: string) =>
      id === '2' ? Promise.reject(new Error('POST failed: 500')) : Promise.resolve(),
    );
    await render();
    (q('mod-queue-select-all') as HTMLInputElement).click();
    fixture.detectChanges();
    q('mod-queue-approve-selected')!.click();
    await settle();
    const outcome = q('mod-queue-outcome')!;
    expect(outcome.getAttribute('role')).toBe('alert');
    expect(outcome.textContent).toContain('Approved 2 posts.');
    expect(outcome.textContent).toContain('1 post could not be approved');
    expect(el().querySelector('[data-queued-id="2"]')).not.toBeNull();
  });

  it('stops and offers the MFA challenge when a decision needs step-up', async () => {
    forum.decideQueuedPost.and.rejectWith(
      new StepUpRequiredError({ retryHeader: 'X-Forum-StepUp', via: 'signal' }, 403, 'requires step-up'),
    );
    await render();
    (q('mod-queue-select-all') as HTMLInputElement).click();
    fixture.detectChanges();
    q('mod-queue-approve-selected')!.click();
    await settle();
    expect(forum.decideQueuedPost).toHaveBeenCalledTimes(1);
    expect(q('mod-queue-step-up')).not.toBeNull();
  });
});
