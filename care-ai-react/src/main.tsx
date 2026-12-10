import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { SharedCasePage } from './components/SharedCasePage';
import './index.css';

const shared = window.location.pathname.match(/^\/shared\/([^/]+)\/?$/);
createRoot(document.getElementById('root')!).render(shared ? <SharedCasePage token={shared[1]} /> : <App />);
