import '@fontsource-variable/sofia-sans-extra-condensed';
import '@fontsource-variable/martian-mono';
import './style.css';
import { App } from './ui/app';

// A link with a card of its own leads to the same page under the address the game uses.
const linked = /^\/(?:([mp])\/([a-z0-9]{12})|(go)\/([a-z0-9-]{2,40}))$/.exec(location.pathname);
if (linked) history.replaceState(null, '', `/#${linked[1] ?? linked[3]}/${linked[2] ?? linked[4]}`);

new App(document.querySelector('#app')!);
