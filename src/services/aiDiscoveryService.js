import {
  collection, doc, getDoc, getDocs, query, where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { normalizeAvailability } from '../utils/availability';

function normalizeSkills(value, baseFee) {
  const parsedBaseFee = baseFee === '' || baseFee === null || baseFee === undefined ? Number.NaN : Number(baseFee);
  const fallbackFee = Number.isFinite(parsedBaseFee) && parsedBaseFee >= 0 ? parsedBaseFee : null;
  if (!Array.isArray(value)) return [];
  return value.map((skill) => {
    if (typeof skill === 'string') {
      const name = skill.trim();
      return name ? { name, description: '', fee: fallbackFee } : null;
    }
    if (!skill || typeof skill.name !== 'string' || !skill.name.trim()) return null;
    const fee = skill.fee === '' || skill.fee === null || skill.fee === undefined
      ? Number.NaN
      : Number(skill.fee);
    return {
      ...skill,
      name: skill.name.trim(),
      fee: Number.isFinite(fee) && fee >= 0 ? fee : fallbackFee,
    };
  }).filter(Boolean);
}

export async function loadAiDiscoveryData() {
  const [teacherSnapshot, classSnapshot] = await Promise.all([
    getDocs(collection(db, 'teacherProfiles')),
    getDocs(query(collection(db, 'classes'), where('status', '==', 'PUBLISHED'))),
  ]);
  const teachers = await Promise.all(teacherSnapshot.docs.map(async (teacherDoc) => {
    const teacherData = teacherDoc.data();
    const userSnapshot = await getDoc(doc(db, 'users', teacherDoc.id));
    const userData = userSnapshot.exists() ? userSnapshot.data() : {};
    return {
      ...teacherData,
      uid: teacherDoc.id,
      fullName: typeof userData.fullName === 'string' ? userData.fullName.trim() : '',
      skills: normalizeSkills(teacherData.skills, teacherData.fee),
      availability: normalizeAvailability(teacherData.availability),
    };
  }));
  const classes = classSnapshot.docs.map((classDoc) => ({ classId: classDoc.id, ...classDoc.data() }));
  return { teachers, classes };
}
