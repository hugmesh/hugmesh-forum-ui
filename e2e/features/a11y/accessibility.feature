@cluster
Feature: Forum accessibility contracts (a11y)
  # The forum-ui carries the org a11y standard. These scenarios assert the REAL
  # markup contracts grounded against the components:
  #   - app.component.html      : skip-link <a class="skip" href="#main-content">
  #                               -> <main id="main-content" tabindex="-1">
  #   - forum-index             : <section role="region" aria-labelledby=…>
  #                               (no search nav: the forum has no search
  #                               surface, forum-bff-api maps no /search, #19)
  #   - topics-list             : <nav aria-label="Topic pagination"> with
  #                               aria-label'd prev/next + aria-live page status
  # @cluster (ships dark): needs the host shell serving the remote so the skip
  # link + landmarks are in the DOM. bddgen compiles every scenario for --list.

  Background:
    Given a clean session

  Scenario: The skip link is the first tab stop and moves focus to main
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum"
    Then "e2e-forum" can tab to the skip link
    And activating the skip link moves focus to the main region "e2e-forum"

  Scenario: The forum index exposes named landmarks and regions
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum"
    Then the categories region has an accessible name "e2e-forum"
    And there is no forum search nav "e2e-forum"

  Scenario: The topic pagination is keyboard-reachable with accessible names
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum/categories/1"
    And "e2e-forum" focuses the next-page button
    Then the pagination nav has an accessible name "e2e-forum"
    And the next-page button has an accessible name "e2e-forum"
    And the page-status region announces politely "e2e-forum"

  Scenario: Focus is restored to the main region after a route change
    Given "e2e-forum" has a seeded session
    When "e2e-forum" navigates to "/social/forum"
    And "e2e-forum" navigates to "/social/forum/categories/1"
    Then focus is restored to the main region after navigation "e2e-forum"
