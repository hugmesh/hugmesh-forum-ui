@cluster
Feature: Create-topic journey + cross-user reach (MULTIUSER)
  # role-gated-surfaces only asserts the create form is VISIBLE — nobody submits
  # it. Here the whole journey runs: e2e-forum fills the create form, POSTs
  # /bff/forum/topics, and lands on the new topic's detail page; then a SECOND
  # real user opens that topic's page (cross-user reach) and reads it. There is
  # no forum search to find it through: forum-bff-api maps no /search, so the
  # search surface was removed (hugmesh-forum-ui#19).
  # @cluster (ships dark): needs the live forum-bff + Casdoor. bddgen compiles.

  Background:
    Given a clean session

  Scenario: A created topic is reachable by another user
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum/create-topic"
    And "e2e-forum" creates a topic titled "journey-orion-thread" with body "First post of the Orion thread."
    Then "e2e-forum" lands on the topic page titled "journey-orion-thread"
    And "e2e-forum-2" opens the topic "journey-orion-thread" that "e2e-forum" landed on

  Scenario: The create journey lands the author on the new topic detail page
    Given "e2e-forum" is logged in
    When "e2e-forum" navigates to "/social/forum/create-topic"
    And "e2e-forum" creates a topic titled "journey-vega-thread" with body "Opening the Vega thread."
    Then "e2e-forum" lands on the topic page titled "journey-vega-thread"
    And "e2e-forum" sees the reply form
