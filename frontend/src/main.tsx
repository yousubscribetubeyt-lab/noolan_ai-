import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Opening /?reset=1 wipes local chats, projects and settings, then reloads clean.
const params = new URLSearchParams(location.search);
if (params.get('reset') === '1') {
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
  params.delete('reset');
  const qs = params.toString();
  history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : ''));
}

createRoot(document.getElementById('root')!).render(<App />);
