import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './style.css';
import './branding.css';
import './twin.css';
import './factory.css';
import {Gate} from './Gate';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Gate><App/></Gate></React.StrictMode>);
