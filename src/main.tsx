import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { backendOutputs, hasBackend } from './data';

async function boot() {
  let Root = <App />;
  if (hasBackend) {
    const [{ Amplify }, { Authenticator }] = await Promise.all([
      import('aws-amplify'),
      import('@aws-amplify/ui-react'),
    ]);
    await import('@aws-amplify/ui-react/styles.css');
    Amplify.configure(backendOutputs as never);
    Root = (
      <Authenticator>
        <App />
      </Authenticator>
    );
  }
  createRoot(document.getElementById('root')!).render(<StrictMode>{Root}</StrictMode>);
}

boot();
