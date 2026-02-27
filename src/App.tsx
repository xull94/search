import '@lark-base-open/js-sdk/dist/style/dashboard.css';
import 'reset-css';
import './App.scss';
import './locales/i18n';
import Search from './components/Search'
import { useTheme } from './hooks';


export default function App() {
  const { bgColor } = useTheme();
  return <Search bgColor={bgColor}/>
}
