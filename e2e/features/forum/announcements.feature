@cluster
Feature: Forum announcements banner publish, see, dismiss persistence (MULTIUSER)
  # The forum announcements banner (sandboxed null-origin iframe body, priority
  # order, dismiss-once persisted to localStorage, non-dismissible pinning,
  # logged-in-only fetch — forum-announcements.*) had ZERO e2e coverage. It is
  # inherently multi-user: an admin publishes a forum-targeted announcement and
  # forum users see it. The publish itself is an admin-bff concern (its own suite
  # owns it); here the GET /bff/announcements/forum payload is pinned ROUTE-SHAPED
  # so the forum-SIDE contract is exercised deterministically — render + sandboxed
  # body + dismiss-once persistence + non-dismissible pinning + logged-in-only.
  # @cluster (ships dark): navigates the host-mounted remote. bddgen compiles.

  Background:
    Given a clean session

  Scenario: A logged-in forum user sees a published announcement and dismisses it for good
    Given "e2e-forum" has a seeded session
    And "e2e-forum" publishes a forum announcement titled "Scheduled maintenance"
    When "e2e-forum" navigates to "/social/forum"
    Then "e2e-forum" sees the announcement banner "Scheduled maintenance"
    When "e2e-forum" dismisses the announcement
    Then "e2e-forum" sees no announcement banner
    When "e2e-forum" reloads
    Then "e2e-forum" sees no announcement banner

  Scenario: A pinned (non-dismissible) announcement offers no dismiss control
    Given "e2e-forum" has a seeded session
    And "e2e-forum" publishes a pinned forum announcement titled "Community guidelines"
    When "e2e-forum" navigates to "/social/forum"
    Then "e2e-forum" sees the announcement banner "Community guidelines"
    And the announcement "Community guidelines" has no dismiss control for "e2e-forum"

  Scenario: An anonymous visitor sees no announcement banner
    Given "anonymous" is anonymous
    When "anonymous" navigates to "/social/forum"
    Then "anonymous" sees no announcement banner
