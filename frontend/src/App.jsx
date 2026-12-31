import { BrowserRouter } from 'react-router-dom';
import PageViewTracker from './components/analytics/PageViewTracker';
import SessionBootstrap from './components/auth/SessionBootstrap';
import AppRouter from './routes/AppRouter';

function App() {
  return (
    <BrowserRouter>
      <PageViewTracker />
      <SessionBootstrap>
        <AppRouter />
      </SessionBootstrap>
    </BrowserRouter>
  );
}

export default App;
