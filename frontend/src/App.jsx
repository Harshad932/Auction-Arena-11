import { BrowserRouter } from 'react-router-dom';
import SessionBootstrap from './components/auth/SessionBootstrap';
import AppRouter from './routes/AppRouter';

function App() {
  return (
    <BrowserRouter>
      <SessionBootstrap>
        <AppRouter />
      </SessionBootstrap>
    </BrowserRouter>
  );
}

export default App;
