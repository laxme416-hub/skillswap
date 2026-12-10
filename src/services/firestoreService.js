import {
  collection, onSnapshot, query, where,
} from 'firebase/firestore';
import { db } from '../firebase/config';

function subscribeToFilteredCollection(collectionName, field, uid, onData, onError, allowedFields) {
  if (!allowedFields.includes(field)) throw new Error(`Unsupported ${collectionName} subscription field: ${field}`);
  if (!uid) throw new Error(`A user ID is required to subscribe to ${collectionName}.`);

  const dataQuery = query(collection(db, collectionName), where(field, '==', uid));
  return onSnapshot(
    dataQuery,
    (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
    onError,
  );
}

export function subscribeToBookings(field, uid, onData, onError) {
  return subscribeToFilteredCollection('bookings', field, uid, onData, onError, ['learnerId', 'teacherId']);
}

export function subscribeToEnrollments(field, uid, onData, onError) {
  return subscribeToFilteredCollection('enrollments', field, uid, onData, onError, ['learnerId', 'alumniId']);
}

export function subscribeToAlumniClasses(uid, onData, onError) {
  return subscribeToFilteredCollection('classes', 'alumniId', uid, onData, onError, ['alumniId']);
}

export function subscribeToPublishedClasses(onData, onError) {
  const publishedClassesQuery = query(collection(db, 'classes'), where('status', '==', 'PUBLISHED'));
  return onSnapshot(
    publishedClassesQuery,
    (snapshot) => onData(snapshot.docs.map((item) => ({ classId: item.id, ...item.data() }))),
    onError,
  );
}

export function subscribeToTeacherReservations(teacherId, onData, onError) {
  if (!teacherId) throw new Error('A teacher ID is required to subscribe to reservations.');

  return onSnapshot(
    collection(db, 'teacherProfiles', teacherId, 'reservations'),
    (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
    onError,
  );
}
