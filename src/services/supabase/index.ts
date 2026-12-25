import type { Services } from '../types';

import { activity } from './activity';
import { auth } from './auth';
import { coach } from './coach';
import { community } from './community';
import { connection } from './connection';
import { ServiceError } from '../errors';
import { event } from './event';
import { feed } from './feed';
import { health } from './health';
import { insights } from './insights';
import { message } from './message';
import { news } from './news';
import { notification } from './notification';
import { photo } from './photo';
import { plan } from './plan';
import { pro } from './pro';
import { safety } from './safety';
import { search } from './search';
import { team } from './team';
import { user } from './user';

/** Real accounts: the server decides, the app only asks and shows. */
export const supabaseServices: Services = {
  auth,
  user,
  insights,
  feed,
  activity,
  event,
  community,
  connection,
  message,
  photo,
  plan,
  coach,
  health,
  pro,
  notification,
  search,
  news,
  safety,
  team,
  restoreDemo: () => Promise.reject(new ServiceError('not_allowed')),
};
