import { registerRootComponent } from 'expo';

// A tarefa de GPS precisa ser registrada antes de qualquer tela.
import './src/gps';
import App from './App';

registerRootComponent(App);
