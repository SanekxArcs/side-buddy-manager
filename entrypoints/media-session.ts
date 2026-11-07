import { hookMediaSession } from '../lib/media-script';

// Registered at page start (main world) while Media controls is on, so next/previous can
// call the same handlers the keyboard's media keys use.
export default defineUnlistedScript(() => hookMediaSession());
