@cluster
Feature: Post edit/delete round-trips with cross-user consequence (MULTIUSER)
  # role-gated-surfaces + moderation-and-ownership only assert the edit/delete
  # controls are VISIBLE; nobody clicks them. Here a REAL edit/delete round-trip
  # is observed by a SECOND independent identity: an owner's edit shows the new
  # body plus the "(edited)" marker to another reader; a moderator (admin) delete
  # removes the VICTIM's post (the victim authors it live first —
  # victim-creates-first); an owner's own delete removes the post for everyone.
  # Each user has a real Casdoor session in its OWN context, so a write is never
  # asserted only in the actor's own page.
  # @cluster (ships dark): needs the live forum-bff + Casdoor. bddgen compiles.

  Background:
    Given a clean session

  Scenario: An owner's edit is seen by another reader with the edited marker
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "lifecycle-edit-src"
    And "e2e-forum" edits their post with body "lifecycle-edit-src" to "lifecycle-edit-dst"
    And "e2e-forum-2" navigates to "/social/forum/topics/1"
    Then "e2e-forum-2" sees "e2e-forum"'s post body "lifecycle-edit-dst" with an edited marker

  Scenario: A moderator deletes a victim's post and the victim sees it gone
    Given "e2e-forum" is logged in in their own context
    And "e2e-admin" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "lifecycle-victim-alpha"
    And "e2e-admin" navigates to "/social/forum/topics/1"
    And "e2e-admin" deletes the post with body "lifecycle-victim-alpha"
    And "e2e-forum" reloads
    Then "e2e-forum" does not see a post with body "lifecycle-victim-alpha"

  Scenario: An owner deletes their own reply and it is gone for a second reader
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "lifecycle-own-beta"
    And "e2e-forum-2" navigates to "/social/forum/topics/1"
    Then "e2e-forum-2" sees a post with body "lifecycle-own-beta"
    When "e2e-forum" deletes the post with body "lifecycle-own-beta"
    And "e2e-forum-2" reloads
    Then "e2e-forum-2" does not see a post with body "lifecycle-own-beta"
