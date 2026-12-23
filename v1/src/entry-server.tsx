import { renderToString } from 'react-dom/server';
import { App, type Content } from './App';

export const render = (data: Content) => renderToString(<App data={data} />);
