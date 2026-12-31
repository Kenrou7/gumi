/** What the install option does on this device. `hidden` = nothing to offer (native app, already installed). */
export type InstallAction = 'hidden' | 'prompt' | 'ios-steps' | 'unsupported';

export type InstallEnv = {
  /** Only the web build can be installed from a browser. */
  isWeb: boolean;
  /** Running as the installed app (display-mode: standalone, or navigator.standalone on iPhone). */
  standalone: boolean;
  /** The browser already fired `appinstalled` in this session. */
  installed: boolean;
  /** The saved `beforeinstallprompt` event, if the browser sent one. */
  hasPromptEvent: boolean;
  userAgent: string;
  /** iPadOS 13+ says "Macintosh" in its user agent; touch points tell it apart from a Mac. */
  maxTouchPoints: number;
};

export const INSTALL_BANNER_KEY = 'gumi.installBannerDismissed';

export function isIosDevice(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function installAction(env: InstallEnv): InstallAction {
  if (!env.isWeb || env.standalone || env.installed) return 'hidden';
  if (env.hasPromptEvent) return 'prompt';
  if (isIosDevice(env.userAgent, env.maxTouchPoints)) return 'ios-steps';
  return 'unsupported';
}

/** The banner is for phones with a session, until it is closed once on this device. */
export function showInstallBanner(
  action: InstallAction,
  opts: { signedIn: boolean; isPhone: boolean; dismissed: boolean },
): boolean {
  return action !== 'hidden' && opts.signedIn && opts.isPhone && !opts.dismissed;
}
