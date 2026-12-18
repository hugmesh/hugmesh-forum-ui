@cluster
Feature: Cross-user reply visibility and concurrent posting (MULTIUSER)
  # The core promise of a forum: one user's REAL write becomes visible to a
  # SECOND independent user. Each user logs in with a real Casdoor session in
  # its own context; e2e-forum's reply is observed in e2e-forum-2's page (and
  # vice-versa), and interleaved replies keep chronological order for a reader.
  # (No same-user-only assertions — the reply is asserted in the OTHER reader's
  # page.)
  # @cluster (ships dark): needs the live forum-bff + Casdoor. bddgen compiles.

  Background:
    Given a clean session

  Scenario: A reply by one user is visible to another user after reload
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "reply-visibility-alpha"
    And "e2e-forum-2" navigates to "/social/forum/topics/1"
    Then "e2e-forum-2" sees a post by "e2e-forum" with body "reply-visibility-alpha"

  Scenario: Interleaved replies from two users keep chronological order
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum-2" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "interleave-one"
    And "e2e-forum-2" posts a reply "interleave-two"
    And "e2e-forum" reloads
    Then "e2e-forum" sees the posts "interleave-one" then "interleave-two" in order
