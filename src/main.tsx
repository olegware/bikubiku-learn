import { render } from 'preact';
import { App } from './app';
import { installLinkInterceptor } from './router';
import './styles.css';

installLinkInterceptor();
render(<App />, document.getElementById('app')!);
