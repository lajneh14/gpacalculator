import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import './style.css';
import './security.js';
import './data.js';
import './firebase-service.js';
import './analytics.js';
import './app.js';
import './admin.js';

if (typeof window.__LOCK_APP_GLOBALS__ === 'function') {
  window.__LOCK_APP_GLOBALS__();
}
