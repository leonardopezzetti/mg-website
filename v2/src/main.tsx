import { createRoot } from 'react-dom/client';
import { App, type Content } from './App';
import './styles.css';

const root = document.getElementById('sito')!;
try {
  const data = JSON.parse(document.getElementById('contenuti')!.textContent!) as Content;
  createRoot(root).render(<App data={data} />);
} catch (error) {
  // A typo in the editable block must never leave a blank page: the static version stays.
  document.documentElement.classList.add('statico');
  console.error('Controlla il blocco "contenuti" in cima al file:', error);
}
