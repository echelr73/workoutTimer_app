// This file can be replaced during build by using the `fileReplacements` array.
// `ng build` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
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

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/plugins/zone-error';  // Included with Angular CLI.
