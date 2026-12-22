import { Routes } from '@angular/router';
import { ForumIndexComponent } from './forum-index.component';
import { TopicsListComponent } from './topics-list.component';
import { TopicDetailComponent } from './topic-detail.component';
import { CreateTopicComponent } from './create-topic.component';
import { ForumProfileComponent } from './forum-profile.component';
import { ModerationQueueComponent } from './moderation-queue.component';
import { ForumCategoriesAdminComponent } from './forum-categories-admin.component';

/** Lazy-loadable routes for the Forum module. Mounted by the host at
 *  /social/forum (see host app.routes.ts) via loadRemoteModule('forum','./routes').
 *
 *  - ''               ForumIndex (categories + the main-page announcements banner)
 *  - categories/:id   TopicsList (paginated topics in a category)
 *  - topics/:id       TopicDetail (the topic + replies + inline reply form)
 *  - create-topic     CreateTopic (gated to forum-role / admin)
 *  - moderation       ModerationQueue (count, queued posts, approve/reject; gates on canModerate)
 *  - admin/categories ForumCategoriesAdmin (ADMIN: list + create categories)
 *  - profile/:subject FORUM PROFILE — embeds OUR federated user-profile fragment
 *                     for the poster (NOT a phpBB profile/memberlist page). */
export const FORUM_ROUTES: Routes = [
  { path: '', component: ForumIndexComponent },
  { path: 'categories/:id', component: TopicsListComponent },
  { path: 'topics/:id', component: TopicDetailComponent },
  { path: 'create-topic', component: CreateTopicComponent },
  { path: 'moderation', component: ModerationQueueComponent },
  { path: 'admin/categories', component: ForumCategoriesAdminComponent },
  { path: 'profile/:subject', component: ForumProfileComponent },
];
