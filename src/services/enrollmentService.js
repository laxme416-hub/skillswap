import {
  collection, doc, getDocs, query, runTransaction, serverTimestamp, where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';

export async function createClassEnrollment({ learner, classId }) {
  const learnerId = learner?.uid;
  if (!learnerId || learner?.role !== 'learner' || auth.currentUser?.uid !== learnerId) {
    throw new Error('Your learner account could not be verified. Sign in again and retry.');
  }
  if (typeof classId !== 'string' || !classId.trim()) throw new Error('The selected class is unavailable.');

  const existingEnrollments = await getDocs(query(
    collection(db, 'enrollments'),
    where('learnerId', '==', learnerId),
  ));
  if (existingEnrollments.docs.some((snapshot) => snapshot.data().classId === classId)) {
    throw new Error('You are already enrolled in this class.');
  }

  const classRef = doc(db, 'classes', classId);
  const learnerRef = doc(db, 'users', learnerId);
  const enrollmentRef = doc(db, 'enrollments', `${learnerId}_${classId}`);
  await runTransaction(db, async (transaction) => {
    const [classSnapshot, learnerSnapshot, enrollmentSnapshot] = await Promise.all([
      transaction.get(classRef),
      transaction.get(learnerRef),
      transaction.get(enrollmentRef),
    ]);

    if (!classSnapshot.exists() || !learnerSnapshot.exists()) {
      throw new Error('The class or learner profile is no longer available.');
    }
    if (enrollmentSnapshot.exists()) throw new Error('You are already enrolled in this class.');

    const classData = classSnapshot.data();
    const learnerData = learnerSnapshot.data();
    if (classData.status !== 'PUBLISHED') throw new Error('This class is no longer open for enrollment.');
    if (learnerData.role !== 'learner' || typeof learnerData.fullName !== 'string' || !learnerData.fullName.trim()) {
      throw new Error('Your learner profile does not have a valid name.');
    }
    if (typeof classData.alumniId !== 'string' || !classData.alumniId) {
      throw new Error('This class has no valid alumni owner.');
    }

    const currentCount = Number.isFinite(Number(classData.enrolledCount)) ? Number(classData.enrolledCount) : 0;
    const capacity = classData.maxStudents === null || classData.maxStudents === undefined
      ? null
      : Number(classData.maxStudents);
    if (capacity !== null && (!Number.isFinite(capacity) || capacity < 0)) {
      throw new Error('This class has an invalid enrollment limit.');
    }
    if (capacity !== null && currentCount >= capacity) {
      throw new Error('This class is full. Choose another class.');
    }

    const fee = Number(classData.fee);
    if (!Number.isFinite(fee) || fee < 0) throw new Error('This class has an invalid fee.');

    transaction.set(enrollmentRef, {
      classId,
      classTitle: typeof classData.title === 'string' ? classData.title : 'Alumni class',
      learnerId,
      learnerName: learnerData.fullName.trim(),
      alumniId: classData.alumniId,
      fee,
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      createdAt: serverTimestamp(),
    });
    transaction.update(classRef, {
      enrolledCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });
  });

  return enrollmentRef.id;
}
