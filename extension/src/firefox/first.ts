/** What runs first on every page of the Firefox build (extension/build/firefox.ts, `FIREFOX_FIRST`). */
import { keepCancelledPress } from './cancelledPress';

keepCancelledPress(window);
