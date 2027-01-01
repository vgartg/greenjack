import '@fontsource-variable/sofia-sans-extra-condensed';
import '@fontsource-variable/martian-mono';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/old-standard-tt/cyrillic-400.css';
import '@fontsource/old-standard-tt/cyrillic-700.css';
import './style.css';
import { App } from './ui/app';

// A link with a card of its own leads to the same page under the address the game uses.
const linked = /^\/([mp])\/([a-z0-9]{12})$/.exec(location.pathname);
if (linked) history.replaceState(null, '', `/#${linked[1]}/${linked[2]}`);

new App(document.querySelector('#app')!);
