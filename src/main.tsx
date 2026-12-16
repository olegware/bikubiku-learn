import { render } from 'preact';
import { App } from './app';
import { installLinkInterceptor } from './router';
import './styles/base.css';
import './styles/student.css';
import './styles/reader.css';
import './styles/teacher.css';

installLinkInterceptor();
render(<App />, document.getElementById('app')!);
