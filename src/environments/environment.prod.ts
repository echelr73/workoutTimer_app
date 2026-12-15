export const environment = {
  production: true,
  // Configuración web de Firebase (proyecto training-time-app). No es secreta:
  // la seguridad la dan las reglas de Firestore. Si apiKey está vacío, el login queda deshabilitado.
  firebase: {
    apiKey: 'AIzaSyDBZNPm1JlWg2yS9CkZgIYwY7xKXXOOyds',
    authDomain: 'training-time-app.firebaseapp.com',
    projectId: 'training-time-app',
    storageBucket: 'training-time-app.firebasestorage.app',
    messagingSenderId: '836018576874',
    appId: '1:836018576874:web:01d388077dccb904af2693',
  },
};
