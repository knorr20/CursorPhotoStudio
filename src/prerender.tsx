import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';
import { StaticRouter } from 'react-router-dom';
import App from './App';

export function render(path: string): Promise<{ head: string; html: string }> {
  const context: { helmet?: HelmetServerState } = {};
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    let html = '';
    output.setEncoding('utf8');
    output.on('data', text => { html += text; });
    output.on('error', reject);
    output.on('end', () => {
      const tags = context.helmet;
      if (!tags) return reject(new Error('No route metadata for ' + path));
      const head = [tags.title, tags.meta, tags.link, tags.script].map(tag => tag.toString()).join('\n');
      resolve({ head, html });
    });
    const stream = renderToPipeableStream(
      <HelmetProvider context={context}>
        <StaticRouter location={path}><App /></StaticRouter>
      </HelmetProvider>,
      { onAllReady() { stream.pipe(output); }, onError: reject, onShellError: reject },
    );
  });
}
