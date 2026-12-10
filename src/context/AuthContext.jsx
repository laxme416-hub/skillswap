/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection, doc, getDoc, getDocs, limit, query, runTransaction, serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { friendlyAuthError, validateRoleEmail } from '../utils/authHelpers';

const AuthContext = createContext(null);
const VALID_ROLES = ['learner', 'teacher', 'alumni'];

function roleProfileData(role, uid) {
  const base = { uid, updatedAt: serverTimestamp() };
  if (role === 'teacher') return { ...base, headline: '', about: '', experience: '', education: '', skills: [], availability: [] };
  if (role === 'alumni') return { ...base, headline: '', about: '', skills: [], experience: '', education: '' };
  return null;
}

function roleProfileCollection(role) {
  if (role === 'teacher') return 'teacherProfiles';
  if (role === 'alumni') return 'alumniProfiles';
  return null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileStatus, setProfileStatus] = useState('loading');
  const [profileError, setProfileError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [pendingProfile, setPendingProfile] = useState(null);
  const requestId = useRef(0);

  const loadProfile = useCallback(async (firebaseUser) => {
    const request = ++requestId.current;
    if (!firebaseUser) {
      setProfile(null);
      setProfileError('');
      setProfileLoading(false);
      setProfileStatus('signedOut');
      return { status: 'signedOut', profile: null };
    }

    setProfile(null);
    setProfileError('');
    setProfileLoading(true);
    setProfileStatus('loading');
    try {
      const snapshot = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (request !== requestId.current) return { status: 'stale', profile: null };
      if (!snapshot.exists()) {
        const misplaced = await getDocs(query(
          collection(db, 'users'),
          where('uid', '==', firebaseUser.uid),
          limit(1),
        ));
        if (request !== requestId.current) return { status: 'stale', profile: null };
        if (!misplaced.empty) {
          const misplacedId = misplaced.docs[0].id;
          const message = `Your profile exists at users/${misplacedId}, but must be stored at users/${firebaseUser.uid}. Contact the project administrator; your data was not changed.`;
          setProfileError(message);
          setProfileStatus('invalid');
          return { status: 'invalid', profile: null };
        }
        setProfileStatus('missing');
        return { status: 'missing', profile: null };
      }

      const data = snapshot.data();
      if (data.uid && data.uid !== firebaseUser.uid) {
        const message = 'Your profile document ID does not match its stored UID. Contact the project administrator; your data was not changed.';
        setProfileError(message);
        setProfileStatus('invalid');
        return { status: 'invalid', profile: null };
      }
      if (!VALID_ROLES.includes(data.role)) {
        const message = 'Your account profile has a missing or invalid role. Contact the project administrator; your account has not been changed.';
        setProfileError(message);
        setProfileStatus('invalid');
        return { status: 'invalid', profile: null };
      }

      const profileName = typeof data.fullName === 'string' ? data.fullName.trim() : '';
      const firebaseName = typeof firebaseUser.displayName === 'string' ? firebaseUser.displayName.trim() : '';
      const profileEmail = typeof data.email === 'string' ? data.email : '';
      const firebaseEmail = typeof firebaseUser.email === 'string' ? firebaseUser.email : '';
      const loadedProfile = {
        ...data,
        uid: firebaseUser.uid,
        fullName: profileName || firebaseName || 'Skill Swap User',
        email: profileEmail || firebaseEmail,
      };
      setProfile(loadedProfile);
      setProfileStatus('ready');
      return { status: 'ready', profile: loadedProfile };
    } catch (error) {
      if (request !== requestId.current) return { status: 'stale', profile: null };
      const message = friendlyAuthError(error);
      setProfileError(message);
      setProfileStatus('error');
      return { status: 'error', profile: null, error };
    } finally {
      if (request === requestId.current) setProfileLoading(false);
    }
  }, []);

  const loadCurrentProfile = useCallback(async (firebaseUser) => {
    let loaded;
    do {
      loaded = await loadProfile(firebaseUser);
    } while (loaded.status === 'stale' && auth.currentUser?.uid === firebaseUser.uid);
    return loaded;
  }, [loadProfile]);

  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => {
    setUser(firebaseUser);
    setProfileLoading(Boolean(firebaseUser));
    setAuthLoading(false);
    await loadProfile(firebaseUser);
  }), [loadProfile]);

  const ensureRoleMatches = (loaded, expectedRole) => {
    if (loaded.status === 'missing') {
      const error = new Error('No Skill Swap profile was found for this account. Use Recover profile to safely complete setup without creating another account.');
      error.code = 'profile/missing';
      throw error;
    }
    if (loaded.status === 'invalid') {
      const error = new Error('Your Skill Swap profile has an invalid role. Contact the project administrator; do not register again.');
      error.code = 'profile/invalid';
      throw error;
    }
    if (loaded.status === 'error') {
      const error = new Error(loaded.error ? friendlyAuthError(loaded.error) : 'Could not load your profile. Please try again.');
      error.code = 'profile/load-failed';
      throw error;
    }
    if (loaded.status !== 'ready') {
      const error = new Error('Could not verify your account profile. Please try again.');
      error.code = 'profile/unavailable';
      throw error;
    }
    if (expectedRole && loaded.profile.role !== expectedRole) {
      throw new Error(`This account is registered as ${loaded.profile.role}. Choose the correct role to continue.`);
    }
    if (!validateRoleEmail(loaded.profile.email, loaded.profile.role)) {
      throw new Error(`The email on this ${loaded.profile.role} profile does not meet its email requirements. Contact the project administrator.`);
    }
    return loaded.profile;
  };

  const createProfileDocuments = useCallback(async (firebaseUser, details) => {
    const { role, fullName } = details;
    if (!VALID_ROLES.includes(role)) throw new Error('Select a valid account role.');
    if (!validateRoleEmail(firebaseUser.email, role)) {
      throw new Error(role === 'alumni' ? 'Enter a valid email address.' : 'Learners and teachers must use an @xime.org email.');
    }
    const userRef = doc(db, 'users', firebaseUser.uid);
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: firebaseUser.uid,
      fullName,
      email: firebaseUser.email,
      role,
      createdAt: serverTimestamp(),
      profileCompleted: false,
    });
    const profileCollection = roleProfileCollection(role);
    if (profileCollection) {
      batch.set(doc(db, profileCollection, firebaseUser.uid), roleProfileData(role, firebaseUser.uid));
    }
    await batch.commit();
    setPendingProfile(null);
    return loadCurrentProfile(firebaseUser);
  }, [loadCurrentProfile]);

  const register = useCallback(async ({ role, fullName, email, password }) => {
    setIsRegistering(true);
    let credential;
    try {
      if (!VALID_ROLES.includes(role)) throw new Error('Select a valid account role.');
      if (!validateRoleEmail(email, role)) {
        throw new Error(role === 'alumni' ? 'Enter a valid email address.' : 'Learners and teachers must use an @xime.org email.');
      }
      credential = await createUserWithEmailAndPassword(auth, email, password);
      const details = { role, fullName: typeof fullName === 'string' ? fullName.trim() : '', email: credential.user.email };
      setPendingProfile(details);
      try {
        const loaded = await createProfileDocuments(credential.user, details);
        return ensureRoleMatches(loaded, role);
      } catch (error) {
        await loadCurrentProfile(credential.user);
        const recoveryError = new Error(`Your Firebase account was created, but Skill Swap profile setup did not finish. Use Recover profile to complete setup without registering again. ${friendlyAuthError(error)}`);
        recoveryError.code = 'profile/setup-failed';
        throw recoveryError;
      }
    } finally {
      setIsRegistering(false);
    }
  }, [createProfileDocuments, loadCurrentProfile]);

  const login = useCallback(async ({ email, password }) => {
    setIsLoggingIn(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      setUser(credential.user);
      setAuthLoading(false);
      const loaded = await loadCurrentProfile(credential.user);
      return ensureRoleMatches(loaded);
    } finally {
      setIsLoggingIn(false);
    }
  }, [loadCurrentProfile]);

  const googleSignIn = useCallback(async ({ role, registration = false }) => {
    setIsLoggingIn(true);
    try {
      if (!VALID_ROLES.includes(role)) throw new Error('Select a valid account role.');
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const firebaseUser = credential.user;
      setUser(firebaseUser);
      setAuthLoading(false);

      const loaded = await loadCurrentProfile(firebaseUser);
      if (loaded.status === 'ready') {
        return ensureRoleMatches(loaded);
      }
      if (loaded.status === 'invalid' || loaded.status === 'error') return ensureRoleMatches(loaded, role);

      const isNewUser = getAdditionalUserInfo(credential)?.isNewUser;
      if (loaded.status === 'missing' && registration && isNewUser) {
        if (!validateRoleEmail(firebaseUser.email, role)) {
          await signOut(auth);
          throw new Error(role === 'alumni' ? 'Google did not provide a valid email address.' : 'Learners and teachers must use a Google account ending in @xime.org.');
        }
        const details = { role, fullName: firebaseUser.displayName || 'Skill Swap User', email: firebaseUser.email };
        setPendingProfile(details);
        try {
          const initialized = await createProfileDocuments(firebaseUser, details);
          return ensureRoleMatches(initialized, role);
        } catch (error) {
          await loadCurrentProfile(firebaseUser);
          const recoveryError = new Error(`Google account created, but profile setup did not finish. Use Recover profile to complete setup. ${friendlyAuthError(error)}`);
          recoveryError.code = 'profile/setup-failed';
          throw recoveryError;
        }
      }

      if (loaded.status === 'missing') {
        const error = new Error('This Google account has no Skill Swap profile. Use Recover profile to complete setup without creating another account.');
        error.code = 'profile/missing';
        throw error;
      }
      throw new Error('Could not verify your Google account profile.');
    } finally {
      setIsLoggingIn(false);
    }
  }, [createProfileDocuments, loadCurrentProfile]);

  const initializeMissingProfile = useCallback(async ({ role, fullName }) => {
    if (!user || profileStatus !== 'missing') {
      throw new Error('Profile recovery is only available for a signed-in account with a missing profile.');
    }
    const nameCandidate = fullName || pendingProfile?.fullName || user.displayName;
    const name = typeof nameCandidate === 'string' ? nameCandidate.trim() : '';
    if (!name) throw new Error('Enter your full name to recover the profile.');
    if (!validateRoleEmail(user.email, role)) {
      throw new Error(role === 'alumni' ? 'This account does not have a valid email address.' : 'Learners and teachers must use an @xime.org email.');
    }
    const userRef = doc(db, 'users', user.uid);
    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(userRef);
      if (existing.exists()) {
        throw new Error('A profile now exists for this account. Sign in again to load its stored role; it was not changed.');
      }
      const teacherRef = doc(db, 'teacherProfiles', user.uid);
      const alumniRef = doc(db, 'alumniProfiles', user.uid);
      const [teacherProfile, alumniProfile] = await Promise.all([
        transaction.get(teacherRef),
        transaction.get(alumniRef),
      ]);
      if (teacherProfile.exists() && alumniProfile.exists()) {
        throw new Error('Teacher and alumni profile records both exist for this account. Contact the project administrator; no records were changed.');
      }
      if (teacherProfile.exists() && role !== 'teacher') {
        throw new Error('An existing teacher profile was found. Recover this account as a teacher; the profile was not changed.');
      }
      if (alumniProfile.exists() && role !== 'alumni') {
        throw new Error('An existing alumni profile was found. Recover this account as an alumna/alumnus; the profile was not changed.');
      }
      const profileCollection = roleProfileCollection(role);
      transaction.set(userRef, {
        uid: user.uid,
        fullName: name,
        email: user.email,
        role,
        createdAt: serverTimestamp(),
        profileCompleted: false,
      });
      if (profileCollection && !(role === 'teacher' ? teacherProfile.exists() : alumniProfile.exists())) {
        transaction.set(doc(db, profileCollection, user.uid), roleProfileData(role, user.uid));
      }
    });
    setPendingProfile(null);
    const loaded = await loadCurrentProfile(user);
    return ensureRoleMatches(loaded, role);
  }, [loadCurrentProfile, pendingProfile, profileStatus, user]);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await signOut(auth);
      setUser(null);
      setProfile(null);
      setProfileStatus('signedOut');
      setPendingProfile(null);
    } finally {
      setIsLoggingOut(false);
    }
  }, []);

  const resetPassword = useCallback((email) => sendPasswordResetEmail(auth, email), []);
  const value = {
    firebaseUser: user, userProfile: profile, user, profile, role: profile?.role || null, authLoading, profileLoading,
    profileStatus, profileError, pendingProfile,
    loading: authLoading || profileLoading, isLoading: authLoading || profileLoading, isLoggingIn, isRegistering, isLoggingOut,
    login, register, googleSignIn, logout, resetPassword, refreshProfile: () => loadCurrentProfile(user),
    initializeMissingProfile,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
