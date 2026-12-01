import { portalPlay } from './portal';
import { readAdoption } from './playMode';

if (!portalPlay) {
  const modePreference = 'tama_dog_chi_last_mode_v1';
  const url = new URL(window.location.href);
  const { searchParams } = url;
  const explicit = searchParams.get('mode');

  try {
    if (explicit === 'play' || (explicit === 'own' && readAdoption())) {
      localStorage.setItem(modePreference, explicit);
    } else if (url.pathname === '/' && !url.hash && url.search === '?source=home') {
      const savedMode = localStorage.getItem(modePreference);
      const resume = savedMode === 'play' ? 'play' : readAdoption() ? 'own' : null;
      if (resume) {
        searchParams.set('mode', resume);
        window.history.replaceState(window.history.state, '', url);
      }
    }
  } catch {
    // A browser that denies storage can still open the normal entry screen.
  }
}
