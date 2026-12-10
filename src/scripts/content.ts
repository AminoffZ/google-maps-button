import { TRANSLATIONS } from './internal/translations';
import storage, { LOGO_ENABLED } from './shared/storage';

function addLogo(mapsSpan: HTMLSpanElement) {
  // Style the maps button to include the logo
  mapsSpan.style.justifyContent = 'center';
  mapsSpan.style.display = 'flex';
  mapsSpan.style.flexDirection = 'row-reverse';

  // Add the logo
  const logo = document.createElement('img');
  logo.src = chrome.runtime.getURL('assets/images/icon16.png');
  logo.alt = '';
  mapsSpan.appendChild(logo);
}

/**
 * Create a maps button in the google search page
 * that will redirect to google maps with the search query.
 *
 * @param options - The options for the maps button
 * @param options.location - The user location
 * @param options.retries - The number of retries to create the maps button
 */
function createMapsButton(options: { location: string; retries: number }) {
  try {
    const search =
      document.querySelector<HTMLTextAreaElement>('textarea[name="q"]') ??
      document.querySelector('textarea');

    if (!search) {
      throw 'search bar not found';
    }

    const searchText = encodeURIComponent(search.value);

    // Selector might change in the future
    const nav = document.querySelector('.beZ0tf[role=list]');
    if (!nav) {
      throw 'nav not found';
    }

    const language = document.documentElement.lang.split('-')[0];
    const translations = TRANSLATIONS[language] ?? TRANSLATIONS.en;
    const mapsLabel = translations.Maps;

    // Keep links in top-level tabs and skip links inside the More dropdown.
    const navLinks = Array.from(
      nav.querySelectorAll<HTMLAnchorElement>(
        ':scope > [role=listitem] a[href]'
      )
    ).filter((link) => link.closest('[role=listitem]')?.parentElement === nav);
    const existingMapsLink = navLinks.find(
      (link) =>
        [translations['Add Maps'], translations['Add Map'], mapsLabel].includes(
          link.getAttribute('aria-label') ?? ''
        ) || link.textContent?.trim() === mapsLabel
    );
    const templateLink = existingMapsLink ?? navLinks.at(-2) ?? navLinks.at(0);
    const tab = templateLink?.closest('[role=listitem]');
    if (!tab) {
      throw 'search tabs not found';
    }

    const mapsElement = existingMapsLink
      ? tab
      : (tab.cloneNode(true) as Element);
    const mapsLink = existingMapsLink ?? mapsElement.querySelector('a[href]');
    const mapsText = mapsLink?.querySelector('span');
    if (!mapsLink || !mapsText) {
      throw 'Maps link or label not found';
    }

    mapsText.textContent = mapsLabel;
    mapsLink.setAttribute('aria-label', mapsLabel);
    mapsLink.removeAttribute('ping');
    mapsLink.removeAttribute('jsaction');
    const location = options.location ? `/@${options.location}` : '';
    mapsLink.setAttribute(
      'href',
      `https://www.google.com/maps/search/${searchText}${location}`
    );

    // Add the logo if it is enabled
    storage.get(LOGO_ENABLED, (result) => {
      if (result[LOGO_ENABLED] === 'true') {
        addLogo(mapsText);
      }
    });

    // Set the button as the second element in the nav bar
    nav.insertBefore(mapsElement, nav.children[1]);
  } catch (e) {
    console.error(e);
    if (options.retries > 0) {
      console.log('Retrying...');
      setTimeout(
        () =>
          createMapsButton({
            location: options.location,
            retries: options.retries - 1,
          }),
        1000
      );
    }
  }
}

function main() {
  // @ts-ignore
  if (typeof InstallTrigger !== 'undefined') {
    // Firefox
    createMapsButton({ location: '', retries: 3 });
    return;
  }

  // https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition
  navigator.geolocation.getCurrentPosition(
    (success) => {
      const location = success.coords.latitude + ',' + success.coords.longitude;
      createMapsButton({ location: location, retries: 3 });
    },
    (error) => {
      console.error(error);
      createMapsButton({ location: '', retries: 3 });
    },
    {
      maximumAge: Infinity,
      enableHighAccuracy: false,
      timeout: 500,
    }
  );
}

main();
