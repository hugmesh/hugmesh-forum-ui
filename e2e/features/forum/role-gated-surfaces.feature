@cluster
Feature: Forum role-gated surfaces (USER-SITUATIONAL ALLOW + DENY)
  # phpBB-backed forum surfaces gate the post/reply/new-topic affordances on the
  # canPost flag (roles ∋ 'forum' OR 'e2e-admin') and the moderate affordances on
  # canModerate (roles ∋ 'admin' OR mod+forum). The whole feature is @cluster
  # (ships dark in wave 2b) because it navigates the host-mounted remote and
  # needs the forum-bff to serve categories/topics; bddgen still compiles every
  # scenario so `playwright test --list` proves the Gherkin parses.
  #
  # Surfaces grounded against src/app/*.component.html:
  #   forum-index   -> [data-testid="forum-new-topic"]; the old "forum-search-link"
  #                    is asserted ABSENT (forum-bff-api maps no /search, #19)
  #   topics-list   -> "topics-new-topic"
  #   topic-detail  -> "reply-body"/"reply-submit" (ALLOW) | "reply-gated" (DENY)
  #   create-topic  -> "create-title"/"create-body"/"create-submit" | "create-gated"

  Background:
    Given a clean session

  # ── ALLOW: a forum-role user gets the post affordances ─────────────────────
  Scenario: A forum-role user sees the new-topic affordance on the index
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum"
    Then "e2e-forum" sees the forum index heading
    And "e2e-forum" sees the "forum-new-topic" control
    And "e2e-forum" does not see the "forum-search-link" control

  Scenario: A forum-role user can open and use the reply form on an unlocked topic
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum/topics/1"
    Then "e2e-forum" sees the "reply-body" control
    And "e2e-forum" sees the "reply-submit" control
    And "e2e-forum" does not see the "reply-gated" control

  Scenario: A forum-role user sees the create-topic form, not the gated helptext
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum/create-topic"
    Then "e2e-forum" sees the "create-title" control
    And "e2e-forum" sees the "create-body" control
    And "e2e-forum" sees the "create-submit" control
    And "e2e-forum" does not see the "create-gated" control

  # ── ALLOW ceiling: an admin reaches forum surfaces via the gateway bypass ───
  Scenario: An admin sees the post affordances even without an explicit forum role
    Given "e2e-admin" has a seeded session
    When "e2e-admin" navigates to "/social/forum"
    Then "e2e-admin" sees the "forum-new-topic" control

  # ── DENY: a plain user (no forum role) gets the gated helptext, no form ─────
  Scenario: A plain user is denied the new-topic affordance on the index
    Given "e2e-user" has a seeded session
    When "e2e-user" navigates to "/social/forum"
    Then "e2e-user" sees the forum index heading
    And "e2e-user" does not see the "forum-new-topic" control

  Scenario: A plain user sees the reply-gated helptext instead of the reply form
    Given "e2e-user" has a seeded session
    When "e2e-user" navigates to "/social/forum/topics/1"
    Then "e2e-user" sees the "reply-gated" gated helptext
    And "e2e-user" does not see the "reply-body" control
    And "e2e-user" does not see the "reply-submit" control

  Scenario: A plain user sees the create-gated helptext instead of the create form
    Given "e2e-user" has a seeded session
    When "e2e-user" navigates to "/social/forum/create-topic"
    Then "e2e-user" sees the "create-gated" gated helptext
    And "e2e-user" does not see the "create-submit" control

  # ── DENY (subtle): a BARE mod (no forum role) is read-only here ─────────────
  Scenario: A bare mod without the forum role cannot post or moderate
    Given "e2e-mod" has a seeded session
    When "e2e-mod" navigates to "/social/forum/topics/1"
    Then "e2e-mod" sees the "reply-gated" gated helptext
    And "e2e-mod" does not see the "reply-submit" control

  # ── Locked topic: even a forum user gets no reply form ──────────────────────
  Scenario: A forum-role user sees the locked-topic notice and no reply form
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum/topics/99"
    Then "e2e-forum" sees the locked-topic notice
    And "e2e-forum" does not see the "reply-submit" control
