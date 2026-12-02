import type { User } from 'firebase/auth';
import { onUser, signIn, signOut } from '../lib/firebase';

type State = 'loading' | 'signed-out' | 'not-allowed' | 'allowed';

/**
 * Drive an AuthGate element. `onAllowed` runs each time an allowed user is
 * present and returns a cleanup, called when that user signs out or changes.
 */
export function initGate(root: HTMLElement, onAllowed: (user: User) => () => void): void {
  let stop: (() => void) | undefined;
  const errorEl = root.querySelector<HTMLElement>('[data-gate-error]');

  const show = (state: State) => {
    root.dataset.state = state;
    for (const el of root.querySelectorAll<HTMLElement>('[data-gate]')) {
      // only this gate's own panels, not those of a nested gate
      if (el.closest('[data-auth-gate]') === root) el.hidden = el.dataset.gate !== state;
    }
  };

  root.querySelector<HTMLButtonElement>('[data-sign-in]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    if (errorEl) errorEl.textContent = '';
    try {
      await signIn();
    } catch {
      if (errorEl) errorEl.textContent = 'Sign-in didn’t work. Please try again.';
    } finally {
      btn.disabled = false;
    }
  });
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-sign-out]')) {
    b.addEventListener('click', () => void signOut());
  }

  onUser((user, allowed) => {
    stop?.();
    stop = undefined;
    for (const el of root.querySelectorAll<HTMLElement>('[data-gate-email]')) el.textContent = user?.email ?? '';
    if (!user) show('signed-out');
    else if (!allowed) show('not-allowed');
    else {
      show('allowed');
      stop = onAllowed(user);
    }
  });
}
