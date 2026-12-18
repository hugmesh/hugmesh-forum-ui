@cluster
Feature: VN profile as seen by ANOTHER reader (MULTIUSER)
  # Every VN assertion in vn-profile/vn-combination is same-user ("sees their
  # OWN post"). The feature's whole point is that OTHER readers see the author's
  # sprite/skin/accent. A lookup-keying bug (subject mismatch) would pass the
  # whole same-user suite but fail here. e2e-forum saves a real VN profile;
  # e2e-forum-2, in an independent context, opens the topic and sees
  # e2e-forum's post restyled — while e2e-forum-2's own posts stay classic.
  # @cluster (ships dark): needs live forum-bff vn-profiles + user-bff stickers.

  Background:
    Given a clean session

  Scenario: Another reader sees the author's saved voicebox skin
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum"
    And "e2e-forum" activates the "vn-profile-toggle" control
    And "e2e-forum" chooses the "vn-editor-skin-glass" option
    And "e2e-forum" activates the "vn-editor-save" control
    And "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "vn-cross-user-glass"
    And "e2e-forum-2" navigates to "/social/forum/topics/1"
    Then "e2e-forum-2" sees "e2e-forum"'s post article with vnskin "glass"

  Scenario: A reader's own posts stay classic while the author's are styled
    Given "e2e-forum" is logged in in their own context
    And "e2e-forum-2" is logged in in their own context
    When "e2e-forum" navigates to "/social/forum"
    And "e2e-forum" activates the "vn-profile-toggle" control
    And "e2e-forum" chooses the "vn-editor-skin-neon" option
    And "e2e-forum" activates the "vn-editor-save" control
    And "e2e-forum" navigates to "/social/forum/topics/1"
    And "e2e-forum" posts a reply "vn-neon-by-author"
    And "e2e-forum-2" navigates to "/social/forum/topics/1"
    And "e2e-forum-2" posts a reply "vn-classic-by-reader"
    And "e2e-forum-2" reloads
    Then "e2e-forum-2" sees "e2e-forum"'s post article with vnskin "neon"
    And "e2e-forum-2"'s own post article has no vnskin
