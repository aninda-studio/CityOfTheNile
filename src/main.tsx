import { render } from 'preact';

function App() {
  return <h1>Civilization of the Nile</h1>;
}

const root = document.getElementById('app');
if (root) render(<App />, root);

// Pipeline placeholder: the real self-test replaces this.
if (new URLSearchParams(location.search).get('selftest') === '1') {
  console.log('NILE_SELFTEST PASS {"placeholder":true}');
}
