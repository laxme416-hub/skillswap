import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyB45U3prK-QyPZWA7KJKhIjiUvqcElmmSI',
  authDomain: 'skillswapxime.firebaseapp.com',
  projectId: 'skillswapxime',
  storageBucket: 'skillswapxime.firebasestorage.app',
  messagingSenderId: '348057949442',
  appId: '1:348057949442:web:ebe8fc27b0b705ec501e1b',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
