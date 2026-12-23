import {WebPortalApp} from './ui/WebPortalApp.ts';

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('root');
  if (root) {
    new WebPortalApp(root);
  }
});
