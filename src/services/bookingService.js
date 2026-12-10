import {
  collection, doc, getDocs, query, runTransaction, serverTimestamp, where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import {
  isActiveBookingStatus, isValidDate, normalizeAvailability, normalizeTime, slotReservationId,
} from '../utils/availability';

export async function createBooking({ learner, teacherId, skill, date, time, message, fee }) {
  const learnerId = learner?.uid;
  const selectedSkill = typeof skill === 'string' ? skill.trim() : '';
  const selectedTime = normalizeTime(time);
  const selectedFee = Number(fee);

  if (!auth.currentUser || auth.currentUser.uid !== learnerId || !learnerId) {
    throw new Error('Your learner profile could not be verified. Sign in again and retry.');
  }
  if (learner.role !== 'learner') throw new Error('Only learners can book a teacher session.');
  if (typeof teacherId !== 'string' || !teacherId.trim()) throw new Error('The selected teacher profile is unavailable.');
  if (!selectedSkill) throw new Error('Select a skill before confirming the booking.');
  if (!isValidDate(date) || date < new Date().toISOString().slice(0, 10)) {
    throw new Error('Select a valid future availability date.');
  }
  if (!selectedTime) throw new Error('Select a valid available time slot.');
  if (typeof message !== 'string') throw new Error('Enter a valid message or leave the field blank.');
  if (!Number.isFinite(selectedFee) || selectedFee < 0) throw new Error('The selected skill has an invalid hourly fee.');

  const bookingRef = doc(collection(db, 'bookings'));
  const teacherRef = doc(db, 'teacherProfiles', teacherId);
  const teacherUserRef = doc(db, 'users', teacherId);
  const learnerUserRef = doc(db, 'users', learnerId);
  const reservationRef = doc(
    db,
    'teacherProfiles',
    teacherId,
    'reservations',
    slotReservationId(date, selectedTime),
  );
  const existingBookings = await getDocs(query(
    collection(db, 'bookings'),
    where('teacherId', '==', teacherId),
  ));

  if (existingBookings.docs.some((snapshot) => {
    const booking = snapshot.data();
    return isActiveBookingStatus(booking.status)
      && booking.date === date
      && normalizeTime(booking.time) === selectedTime;
  })) {
    throw new Error('That teacher time slot has already been booked. Choose another available time.');
  }

  await runTransaction(db, async (transaction) => {
    const [teacherSnapshot, teacherUserSnapshot, learnerUserSnapshot, reservationSnapshot] = await Promise.all([
      transaction.get(teacherRef),
      transaction.get(teacherUserRef),
      transaction.get(learnerUserRef),
      transaction.get(reservationRef),
    ]);

    if (!teacherSnapshot.exists() || !teacherUserSnapshot.exists() || !learnerUserSnapshot.exists()) {
      throw new Error('The learner or teacher profile is incomplete. No booking was created.');
    }

    const teacherProfile = teacherSnapshot.data();
    const teacherUser = teacherUserSnapshot.data();
    const learnerUser = learnerUserSnapshot.data();
    const teacherName = typeof teacherUser.fullName === 'string' ? teacherUser.fullName.trim() : '';
    const learnerName = typeof learnerUser.fullName === 'string' ? learnerUser.fullName.trim() : '';
    if (teacherUser.role !== 'teacher' || !teacherName
      || (teacherUser.uid && teacherUser.uid !== teacherId)
      || (teacherProfile.uid && teacherProfile.uid !== teacherId)) {
      throw new Error('The selected teacher has no valid name in their user profile. No booking was created.');
    }
    if (learnerUser.role !== 'learner' || !learnerName
      || (learnerUser.uid && learnerUser.uid !== learnerId)) {
      throw new Error('Your learner user profile has no valid full name. No booking was created.');
    }

    const skillProfile = Array.isArray(teacherProfile.skills)
      ? teacherProfile.skills.find((item) => (
        typeof item === 'string'
          ? item.trim() === selectedSkill
          : item && typeof item.name === 'string' && item.name.trim() === selectedSkill
      ))
      : null;
    if (!skillProfile) throw new Error('The selected skill is no longer offered by this teacher.');
    const rawFee = typeof skillProfile === 'string' ? teacherProfile.fee : skillProfile.fee ?? teacherProfile.fee;
    const currentFee = rawFee === null || rawFee === undefined || rawFee === ''
      ? Number.NaN
      : Number(rawFee);
    if (!Number.isFinite(currentFee) || currentFee < 0) {
      throw new Error('The selected skill has no valid hourly fee. Please choose another skill.');
    }
    if (currentFee !== selectedFee) {
      throw new Error('This skill’s fee changed. Close the booking form and select it again.');
    }

    const availability = normalizeAvailability(teacherProfile.availability);
    const dateAvailability = availability.find((item) => item.date === date);
    if (!dateAvailability?.slots.includes(selectedTime)) {
      throw new Error('That time is no longer available. Refresh availability and choose another slot.');
    }
    if (reservationSnapshot.exists()) {
      throw new Error('That teacher time slot has just been reserved. Choose another available time.');
    }

    transaction.set(reservationRef, {
      bookingId: bookingRef.id,
      teacherId,
      date,
      time: selectedTime,
      createdAt: serverTimestamp(),
    });
    transaction.set(bookingRef, {
      learnerId,
      learnerName,
      teacherId,
      teacherName,
      skill: selectedSkill,
      date,
      time: selectedTime,
      message: message.trim(),
      fee: currentFee,
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      createdAt: serverTimestamp(),
    });
  });

  return bookingRef.id;
}

export async function updateTeacherBookingStatus({ bookingId, teacherId, status }) {
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    throw new Error('Invalid booking status.');
  }

  const bookingRef = doc(db, 'bookings', bookingId);
  await runTransaction(db, async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    if (!bookingSnapshot.exists()) throw new Error('This booking no longer exists.');
    const booking = bookingSnapshot.data();
    if (booking.teacherId !== teacherId) throw new Error('You cannot update another teacher’s booking.');
    if (booking.status !== 'PENDING') throw new Error('This booking has already been processed.');

    const normalizedTime = normalizeTime(booking.time);
    const reservationRef = normalizedTime && isValidDate(booking.date)
      ? doc(db, 'teacherProfiles', teacherId, 'reservations', slotReservationId(booking.date, normalizedTime))
      : null;
    const reservationSnapshot = status === 'REJECTED' && reservationRef
      ? await transaction.get(reservationRef)
      : null;

    transaction.update(bookingRef, { status });
    if (reservationRef && reservationSnapshot?.exists() && reservationSnapshot.data().bookingId === bookingId) {
      transaction.delete(reservationRef);
    }
  });
}
